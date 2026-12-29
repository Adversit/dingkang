import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(`
CREATE TABLE hub_states(owner_id TEXT NOT NULL,module_id TEXT NOT NULL,values_json TEXT NOT NULL,revision INTEGER NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(owner_id,module_id));
CREATE TABLE hub_state_versions(owner_id TEXT NOT NULL,module_id TEXT NOT NULL,revision INTEGER NOT NULL,values_json TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(owner_id,module_id,revision));
CREATE TABLE hub_files(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,module_id TEXT NOT NULL,object_key TEXT NOT NULL UNIQUE,name TEXT NOT NULL,mime_type TEXT NOT NULL,size INTEGER NOT NULL,created_at TEXT NOT NULL);
`);
function statement(sql, args = []) {
  return {
    bind(...values) { return statement(sql, values); },
    async first() { return sqlite.prepare(sql).get(...args) || null; },
    async all() { return { results: sqlite.prepare(sql).all(...args), success: true, meta: { changes: 0 } }; },
    async run() { const result = sqlite.prepare(sql).run(...args); return { results: [], success: true, meta: { changes: Number(result.changes) } }; },
  };
}
const objects = new Map();
const fakeBucket = {
  async put(key, data) { objects.set(key, new Uint8Array(await data.arrayBuffer())); },
  async get(key) { const bytes = objects.get(key); return bytes ? { body: new Blob([bytes]).stream() } : null; },
  async delete(key) { objects.delete(key); },
  async head(key) { return objects.has(key) ? { size: objects.get(key).length } : null; },
};
globalThis.__hubTestEnv = { DB: {
  prepare: statement,
  async batch(statements) {
    sqlite.exec('BEGIN');
    try { const results = []; for (const item of statements) results.push(await item.run()); sqlite.exec('COMMIT'); return results; }
    catch (error) { sqlite.exec('ROLLBACK'); throw error; }
  },
}, BUCKET: fakeBucket };
function moduleUrl(source) {
  return 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText).toString('base64');
}
const serverSource = fs.readFileSync(path.join(root, 'lib/hub/server.ts'), 'utf8').replace("import { env } from 'cloudflare:workers';", 'const env = globalThis.__hubTestEnv;')
  .replaceAll("'./state-contract'", JSON.stringify(moduleUrl(fs.readFileSync(path.join(root, 'lib/hub/state-contract.ts'), 'utf8'))))
  .replaceAll("'./state-modules'", JSON.stringify(moduleUrl(fs.readFileSync(path.join(root, 'lib/hub/state-modules.ts'), 'utf8'))));
const serverUrl = moduleUrl(serverSource);
const stateRouteUrl = moduleUrl(fs.readFileSync(path.join(root, 'lib/hub/state-route.ts'), 'utf8')
  .replaceAll("'./server'", JSON.stringify(serverUrl))
  .replaceAll("'./catalog'", JSON.stringify(moduleUrl(fs.readFileSync(path.join(root, 'lib/hub/catalog.ts'), 'utf8')))));
const calendarUrl = moduleUrl(fs.readFileSync(path.join(root, 'lib/hub/workspace-calendar.ts'), 'utf8'));
const scheduleUrl = moduleUrl(fs.readFileSync(path.join(root, 'lib/hub/calendar-day.ts'), 'utf8')
  .replaceAll("'./workspace-calendar'", JSON.stringify(calendarUrl))
  .replace(/'\.\/(calendar-(?:intent|openings|review))'/g,(_,name)=>
    JSON.stringify(moduleUrl(fs.readFileSync(path.join(root,'lib/hub/'+name+'.ts'),'utf8')))));
const server = await import(serverUrl);
async function route(relative) {
  return import(moduleUrl(fs.readFileSync(path.join(root, 'app/api/hub', relative, 'route.ts'), 'utf8')
    .replaceAll("'@/lib/hub/state-route'", JSON.stringify(stateRouteUrl))
    .replaceAll("'@/lib/hub/server'", JSON.stringify(serverUrl))
    .replaceAll("'@/lib/hub/workspace-calendar'", JSON.stringify(calendarUrl))
    .replaceAll("'@/lib/hub/calendar-day'", JSON.stringify(scheduleUrl))
    .replaceAll("'zod'", JSON.stringify(import.meta.resolve('zod')))));
}
const session = await route('session'), state = await route('state/[moduleId]'), files = await route('files'), file = await route('files/[id]'), imports = await route('import'), exports = await route('export'), health = await route('health');
const origin = 'https://hub.test';
const activeModule = 'yunque-sanguo';
const context = { params: Promise.resolve({ moduleId: activeModule }) };
function req(url = '/api/hub/state/yunque-sanguo', { user = 'alice', method = 'GET', body, headers = {}, form } = {}) {
  const requestHeaders = { ...(user ? { 'oai-authenticated-user-id': user, 'oai-authenticated-user-email': user + '@test.invalid', 'x-hub-user-id': user } : {}), ...(['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ? { origin } : {}), ...(body ? { 'content-type': 'application/json' } : {}), ...headers };
  return new Request(origin + url, { method, headers: requestHeaders, ...(body ? { body: JSON.stringify(body) } : form ? { body: form } : {}) });
}
async function json(response, expected = 200) { assert.equal(response.status, expected); return response.json(); }

test('platform session, account switch and mutation boundaries', async () => {
  assert.equal((await json(await session.GET(req('/api/hub/session', { user: null })))).authenticated, false);
  assert.equal((await json(await session.GET(req('/api/hub/session')))).userId, 'alice');
  await json(await session.GET(req('/api/hub/session', { headers: { 'x-hub-user-id': 'bob' } })), 401);
  await json(await state.GET(req(undefined, { user: null }), context), 401);
  await json(await state.PUT(req(undefined, { method: 'PUT', body: { values: {}, expectedRevision: 0 }, headers: { origin: 'https://other.test' } }), context), 403);
});

test('state CAS is atomic, rejects stale writes and isolates users/modules', async () => {
  assert.deepEqual(await json(await state.GET(req(), context)), { values: {}, revision: 0, updatedAt: null });
  const first = await json(await state.PUT(req(undefined, { method: 'PUT', body: { values: { game: 'first' }, expectedRevision: 0 } }), context));
  assert.equal(first.revision, 1);
  const second = await json(await state.PUT(req(undefined, { method: 'PUT', body: { values: { game: 'second' }, expectedRevision: 1 } }), context));
  assert.equal(second.revision, 2);
  const conflict = await json(await state.PUT(req(undefined, { method: 'PUT', body: { values: { game: 'stale' }, expectedRevision: 1 } }), context), 409);
  assert.deepEqual(conflict.current.values, { game: 'second' });
  assert.equal((await json(await state.GET(req(undefined, { user: 'bob' }), context))).revision, 0);
  assert.equal((await server.readState('alice', 'mistbound-letters')).revision, 0);
  await json(await state.GET(req(), { params: Promise.resolve({ moduleId: 'unknown' }) }), 404);
});

test('20 prior revisions remain readable without mutating the current state', async () => {
  for (let revision = 2; revision < 26; revision++) await server.writeState('alice', activeModule, { expectedRevision: revision, values: { game: 'version-' + (revision + 1) } });
  const history = await json(await state.GET(req('/api/hub/state/yunque-sanguo?history=1'), context));
  assert.equal(history.revision, 26); assert.equal(history.history.length, 20);
  assert.equal(history.history[0].revision, 25); assert.equal(history.history.at(-1).revision, 6);
  const old = await json(await state.GET(req('/api/hub/state/yunque-sanguo?revision=25'), context));
  assert.equal(old.values.game, 'version-25'); assert.equal((await server.readState('alice', activeModule)).revision, 26);
  await json(await state.GET(req('/api/hub/state/yunque-sanguo?revision=1'), context), 404);
});

test('input limits reject invalid keys, non-string values and oversized uploads', async () => {
  await json(await state.PUT(req(undefined, { method: 'PUT', body: { expectedRevision: 26, values: { number: 42 } } }), context), 400);
  await json(await state.PUT(req(undefined, { method: 'PUT', body: { expectedRevision: 26, values: { large: 'a'.repeat(512 * 1024 + 1) } } }), context), 413);
  await json(await state.PUT(req(undefined, { method: 'PUT', body: { expectedRevision: -1, values: {} } }), context), 400);
  await json(await files.POST(req('/api/hub/files', { method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=test', 'content-length': String(27 * 1024 * 1024) } })), 413);
  assert.equal((await server.readState('alice', activeModule)).revision, 26);
});

test('import uses CAS and export contains only this user unified states', async () => {
  await server.writeState('bob', activeModule, { expectedRevision: 0, values: { private: 'bob-only' } });
  const body = { moduleId: activeModule, expectedRevision: 26, owner: 'bob', values: { game: 'imported', 'legacy.pref': '{"music":true}' } };
  assert.equal((await json(await imports.POST(req('/api/hub/import', { method: 'POST', body })))).revision, 27);
  await json(await imports.POST(req('/api/hub/import', { method: 'POST', body })), 409);
  const backup = await json(await exports.GET(req('/api/hub/export')));
  assert.equal(backup.format, 'dingkang-hub-state-backup'); assert.equal(backup.version, 1);
  assert.equal(backup.modules.length, 1); assert.deepEqual(backup.modules[0].values, body.values);
  assert.deepEqual((await server.readState('bob', activeModule)).values, { private: 'bob-only' });
  assert.ok(!JSON.stringify(backup).includes('bob-only'));
});

test('file filters and multipart fields must unambiguously name one target', async () => {
  for (const filter of ['', 'yunque-sanguo&moduleId=mistbound-letters']) {
    await json(await files.GET(req('/api/hub/files?moduleId=' + filter)), 400);
  }
  await json(await files.GET(req('/api/hub/files?moduleId=unknown')), 404);
  for (const duplicate of ['moduleId', 'file']) {
    const form = new FormData();
    form.set('moduleId', activeModule);
    form.set('file', new File(['private'], 'save.json'));
    form.append(duplicate, form.get(duplicate));
    await json(await files.POST(req('/api/hub/files', {method: 'POST', form})), 400);
    assert.equal(objects.size, 0);
  }
});

test('files are private, downloaded as attachments and deleted only by owner', async () => {
  const form = new FormData(); form.set('moduleId', activeModule); form.set('file', new File(['<svg onload="alert(1)"/>'], 'example.svg', { type: 'image/svg+xml' }));
  const result = await json(await files.POST(req('/api/hub/files', { method: 'POST', form })), 201);
  const fileContext = { params: Promise.resolve({ id: result.file.id }) };
  assert.equal(result.file.name, 'example.svg'); assert.equal(result.file.mimeType, 'image/svg+xml'); assert.equal(result.file.object_key, undefined);
  assert.ok([...objects.keys()][0].startsWith('hub/alice/yunque-sanguo/'));
  assert.equal((await json(await files.GET(req('/api/hub/files')))).files.length, 1);
  assert.deepEqual((await json(await files.GET(req('/api/hub/files?moduleId=' + activeModule)))).files, [result.file]);
  assert.deepEqual((await json(await files.GET(req('/api/hub/files?moduleId=mistbound-letters')))).files, []);
  assert.equal((await json(await files.GET(req('/api/hub/files', { user: 'bob' })))).files.length, 0);
  await json(await file.GET(req('/api/hub/files/' + result.file.id, { user: 'bob' }), fileContext), 404);
  const response = await file.GET(req('/api/hub/files/' + result.file.id), fileContext);
  assert.equal(response.headers.get('content-type'), 'application/octet-stream');
  assert.ok(response.headers.get('content-disposition').startsWith('attachment;'));
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('content-security-policy'), 'sandbox');
  assert.match(await response.text(), /svg/);
  await json(await file.DELETE(req('/api/hub/files/' + result.file.id, { method: 'DELETE', user: 'bob' }), fileContext), 404);
  await json(await file.DELETE(req('/api/hub/files/' + result.file.id, { method: 'DELETE' }), fileContext));
  assert.equal(objects.size, 0);
  await json(await file.GET(req('/api/hub/files/' + result.file.id), fileContext), 404);
});

const insertFile = sqlite.prepare('INSERT INTO hub_files(id,owner_id,module_id,object_key,name,mime_type,size,created_at) VALUES(?,?,?,?,?,?,?,?)');
function fixture(owner, id, name, created = '2026-12-19T00:00:00.000Z', module = activeModule) {
  insertFile.run(id, owner, module, 'private/path/' + id, name, 'application/pdf', 123, created);
}
async function filePage(user, params = {}, status = 200) {
  const response = await files.GET(req('/api/hub/files?' + new URLSearchParams(params), { user }));
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  return json(response, status);
}

test('file search uses owner-scoped literal names and handles both page boundaries', async () => {
  const owner = 'search';
  assert.deepEqual(await filePage(owner), { files: [], hasMore: false, nextBefore: null });
  for (let i = 0; i < 200; i++) fixture(owner, 'part-' + i, '演出计划-' + i + '.pdf');
  const full = await filePage(owner, { q: '   ' });
  assert.equal(full.files.length, 200);
  assert.equal(full.hasMore, false);
  assert.equal(full.nextBefore, null);
  fixture(owner, 'early', "早场!100%_A?'s.PDF", '2025-01-01T00:00:00.000Z');
  fixture('another', 'private-match', "早场!100%_A?'s.PDF");
  const first = await filePage(owner);
  assert.equal(first.hasMore, true);
  assert.equal(first.nextBefore, first.files.at(-1).id);
  const last = await filePage(owner, { before: first.nextBefore });
  assert.deepEqual(last, { files: [{ id: 'early', moduleId: activeModule, name: "早场!100%_A?'s.PDF",
    mimeType: 'application/pdf', size: 123, createdAt: '2025-01-01T00:00:00.000Z' }], hasMore: false, nextBefore: null });
  for (const q of ['早场', '!', '%', '_', " a?'S.pdf  ", '100%_']) assert.deepEqual(await filePage(owner, { q }), last);
  assert.deepEqual(await filePage(owner, { before: 'early' }), { files: [], hasMore: false, nextBefore: null });
  for (const q of ['其他', 'private/path', 'search', 'application/pdf', 'part-1']) {
    assert.deepEqual((await filePage(owner, { q })).files, []);
  }
});

test('file pagination rejects ambiguous filters, stale cursors and unverified accounts', async () => {
  const owner = 'boundary';
  fixture(owner, 'owned', 'retained.pdf');
  fixture('different', 'foreign', 'outside.pdf');
  assert.deepEqual((await filePage(owner, { owner: 'different', ownerId: 'different' })).files.map(f => f.id), ['owned']);
  await filePage(null, { before: 'owned' }, 401);
  await json(await files.GET(req('/api/hub/files?q=test', { user: owner, headers: { 'x-hub-user-id': 'different' } })), 401);
  for (const args of [
    [['q', 'a'], ['q', 'b']], [['before', 'owned'], ['before', 'owned']],
    { before: '' }, { before: 'x'.repeat(101) }, { before: 'bad/id' }, { q: '文'.repeat(201) }, { q: 'a\0b' },
  ]) await filePage(owner, args, 400);
  await filePage(owner, { q: '文'.repeat(200) });
  const missing = await filePage(owner, { before: 'absent' }, 400);
  for (const args of [{ before: 'foreign' }, { before: 'owned', q: 'outside' }, { before: 'owned', moduleId: 'mistbound-letters' }]) {
    assert.deepEqual(await filePage(owner, args, 400), missing);
  }
  sqlite.prepare('DELETE FROM hub_files WHERE id=?').run('owned');
  assert.deepEqual(await filePage(owner, { before: 'owned' }, 400), missing);
  assert.deepEqual(await filePage(owner), { files: [], hasMore: false, nextBefore: null });
});

test('file pagination can retry the same cursor after a missing database binding', async () => {
  const owner = 'retry-page';
  fixture(owner, 'retry-new', 'recent.pdf');
  fixture(owner, 'retry-old', 'earlier.pdf', '2025-01-01T00:00:00.000Z');
  const cursor = { before: 'retry-new', q: '.pdf' };
  const db = globalThis.__hubTestEnv.DB;
  try {
    globalThis.__hubTestEnv.DB = undefined;
    await filePage(owner, cursor, 503);
  } finally {
    globalThis.__hubTestEnv.DB = db;
  }
  assert.deepEqual((await filePage(owner, cursor)).files.map(f => f.id), ['retry-old']);
});

// Pass the route's actual SQL through Vercel's translator and statement class. Its
// pool is replaced with an in-memory executor accepting the generated $1…$N bindings.
async function usePostgresAdapter(t) {
  const source = name => fs.readFileSync(path.join(root, 'lib/platform', name + '.ts'), 'utf8');
  const { PostgresStatement } = await import(moduleUrl(source('postgres-binding')
    .replace("'pg'", JSON.stringify(import.meta.resolve('pg')))
    .replace("'./sqlite-query'", JSON.stringify(moduleUrl(source('sqlite-query'))))));
  const pool = {
    async query({ text, values }) {
      const params = Object.fromEntries(values.map((value, i) => ['$' + (i + 1), value]));
      return { command: 'SELECT', rows: sqlite.prepare(text).all(params) };
    },
  };
  const db = globalThis.__hubTestEnv.DB;
  const prepare = db.prepare;
  db.prepare = sql => new PostgresStatement(pool, sql);
  t.after(() => { db.prepare = prepare; });
}

for (const engine of ['sqlite', 'postgres-adapter']) {
  test(engine + ': one cursor spans timestamp ties and filtered pages despite newer arrivals', async t => {
    if (engine === 'postgres-adapter') await usePostgresAdapter(t);
    const filters = { moduleId: activeModule, q: "  现场!%_a?' " };
    const ids = Array.from({ length: 405 }, (_, i) => engine + '-item-' + String(i).padStart(3, '0'));
    const name = "现场!%_A?'s.PDF";
    ids.forEach((id, i) => fixture(engine, id, name, i < 205 ? '2026-12-19T00:00:00.000Z' : '2026-12-18T00:00:00.000Z'));
    fixture(engine, engine + '-different-module', name, undefined, 'mistbound-letters');
    fixture(engine, engine + '-different-name', "现场!100xA?'s.pdf");
    fixture(engine + '-other', engine + '-other-owner', name);
    const first = await filePage(engine, filters);
    fixture(engine, engine + '-new', name, '2026-12-20T00:00:00.000Z');
    const second = await filePage(engine, { ...filters, before: first.nextBefore });
    const last = await filePage(engine, { ...filters, before: second.nextBefore });
    const pages = [first, second, last];
    assert.deepEqual(pages.map(p => [p.files.length, p.hasMore, p.nextBefore]), [
      [200, true, ids[5]], [200, true, ids[210]], [5, false, null],
    ]);
    assert.deepEqual(pages.flatMap(p => p.files.map(f => f.id)), [...ids.slice(0, 205).reverse(), ...ids.slice(205).reverse()]);
    assert.equal((await filePage(engine, filters)).files[0].id, engine + '-new');
    await filePage(engine, { ...filters, before: engine + '-other-owner' }, 400);
  });
}

test('health reads both storage services and requires platform authentication', async () => {
  await json(await health.GET(req('/api/hub/health', { user: null })), 401);
  assert.deepEqual(await json(await health.GET(req('/api/hub/health'))), { ok: true, database: 'ready', storage: 'ready' });
  const original = fakeBucket.head; fakeBucket.head = async () => { throw new Error('unavailable'); };
  assert.equal((await json(await health.GET(req('/api/hub/health')), 503)).storage, 'unavailable'); fakeBucket.head = original;
});

test('an unavailable database leaves the expected revision valid for an explicit retry', async () => {
  const id = 'cloudrush-runner';
  const target = { params: Promise.resolve({ moduleId: id }) };
  const save = () => state.PUT(req('/api/hub/state/' + id, {
    method: 'PUT', body: { expectedRevision: 0, values: { progress: 'retry' } },
  }), target);
  const db = globalThis.__hubTestEnv.DB;
  try {
    globalThis.__hubTestEnv.DB = undefined;
    await json(await save(), 503);
  } finally {
    globalThis.__hubTestEnv.DB = db;
  }
  assert.equal((await json(await save())).revision, 1);
  await json(await save(), 409);
});

test('calendar PATCH moves legacy entries atomically, preserves other keys and supports a clean retry', async () => {
  const { PATCH } = await route('calendar');
  const owner = 'calendar-test', moduleId = 'hub-workspace-calendar';
  const patch = (expectedRevision, operation) => PATCH(req('/api/hub/calendar', {
    user: owner, method: 'PATCH', body: { expectedRevision, operation },
  }));
  const original = { id: 'old-1', date: '2026-11-27', title: 'read', note: '', createdAt: '2026-11-27T10:00:00Z', updatedAt: '2026-11-27T10:00:00Z' };
  await server.writeState(owner, moduleId, { expectedRevision: 0, values: {
    schemaVersion: '1', 'month:2026-11': JSON.stringify({ records: [original], plans: [] }), extra: 'keep',
  } });
  const change = { type: 'upsert-record', input: { ...original, date: '2026-12-03', title: 'write' } };
  const saved = await json(await patch(1, change));
  assert.equal(saved.revision, 2);
  assert.equal(saved.values.extra, 'keep');
  assert.deepEqual(JSON.parse(saved.values['month:2026-11']).records, []);
  assert.equal(JSON.parse(saved.values['month:2026-12']).records[0].createdAt, original.createdAt);
  const conflict = await json(await patch(1, change), 409);
  assert.deepEqual(conflict.current, saved);
  assert.deepEqual(await json(await patch(conflict.current.revision, change)), saved);
  const backup = await json(await exports.GET(req('/api/hub/export', { user: owner })));
  assert.deepEqual(backup.modules.find(m => m.moduleId === moduleId).values, saved.values);
  const history = await server.readStateRevision(owner, moduleId, 1);
  assert.equal(JSON.parse(history.values['month:2026-11']).records[0].date, original.date);
  await json(await patch(2, { ...change, input: { ...change.input, date: '2026-02-30' } }), 400);
  await json(await patch(2, { ...change, input: { ...change.input, title: '  ' } }), 400);
  const removed = await json(await patch(2, { type: 'delete-record', id: original.id, date: original.date }));
  assert.deepEqual(JSON.parse(removed.values['month:2026-12']).records, []);
  assert.equal(removed.revision, 3);
  const plan = { type: 'upsert-plan', input: { id: 'p1', date: '2026-12-03', title: 'review', note: '', status: 'done' } };
  const planSaved = await json(await patch(3, plan));
  assert.deepEqual(await json(await patch(4, plan)), planSaved);
  assert.equal(JSON.parse(planSaved.values['month:2026-12']).plans.length, 1);
});

test('calendar edits preserve third-party metadata and decline unreadable or newer snapshots without a write', async () => {
  const { PATCH } = await route('calendar');
  const owner = 'calendar-compatible', moduleId = 'hub-workspace-calendar';
  const other = { id: 'legacy', date: '2026-12-01', title: 'old', extension: { color: 'blue' } };
  const original = { id: 'move', date: '2026-12-02', title: 'move', note: '', customTag: 'preserve' };
  const base = { schemaVersion: '1', 'month:2026-12': JSON.stringify({ tag: 'calendar', plans: [], records: [other, original] }) };
  const update = { type: 'upsert-record', input: { id: 'move', date: '2027-01-03', title: 'rescheduled', note: '' } };
  const submit = revision => PATCH(req('/api/hub/calendar', { user: owner, method: 'PATCH', body: { expectedRevision: revision, operation: update } }));
  const initial = await server.writeState(owner, moduleId, { expectedRevision: 0, values: base });
  let result = await json(await submit(initial.revision));
  assert.deepEqual(JSON.parse(result.values['month:2026-12']), { tag: 'calendar', plans: [], records: [other] });
  assert.equal(JSON.parse(result.values['month:2027-01']).records[0].customTag, 'preserve');
  for (const values of [{ ...base, schemaVersion: '2' }, { ...base, 'month:2026-12': '{bad' },
    { ...base, 'month:2026-12': JSON.stringify({ records: [{ bad: true }] }) }]) {
    result = await server.writeState(owner, moduleId, { expectedRevision: result.revision, values });
    await json(await submit(result.revision), 422);
    assert.deepEqual(await server.readState(owner, moduleId), result);
  }
});

const daybook='hub-workspace-calendar';
const agenda=[
  {id:'meeting',date:'2026-12-31',title:'09:00–10:00 评审'},
  {id:'interview',date:'2027-01-01',title:'10:00 访谈'},
];

async function schedule(user,expectedRevision,input=agenda,headers={},query='') {
  const {PATCH}=await route('calendar');
  return PATCH(req('/api/hub/calendar'+query,{user,headers,method:'PATCH',
    body:{expectedRevision,operation:{type:'create-plans',input},owner:'another-account'}}));
}

test('calendar batch commits once across months, preserves original records, and survives loss of acknowledgement',async()=>{
  const owner='calendar-new-year';
  const old={id:'legacy',date:'2026-12-01',title:'旧计划',externalColor:'blue'};
  const before=await server.writeState(owner,daybook,{expectedRevision:0,values:{
    other:'untouched','month:2026-12':JSON.stringify({plans:[old],extra:true}),
  }});
  const saved=await json(await schedule(owner,1));
  assert.equal(saved.revision,2);
  assert.equal(saved.values.other,'untouched');
  const dec=JSON.parse(saved.values['month:2026-12']);
  const jan=JSON.parse(saved.values['month:2027-01']);
  assert.deepEqual(dec.plans[1],old);
  assert.equal(dec.extra,true);
  assert.deepEqual([dec.plans[0],jan.plans[0]].map(({id,date,title})=>({id,date,title})),agenda);
  assert.equal(dec.plans[0].createdAt,jan.plans[0].createdAt);
  assert.equal(dec.plans[0].status,'todo');
  assert.equal(jan.plans[0].note,'');
  assert.deepEqual((await json(await schedule(owner,1),409)).current,saved);
  assert.deepEqual(await json(await schedule(owner,2)),saved);
  assert.deepEqual(await server.readStateRevision(owner,daybook,1),before);
  assert.equal((await server.stateHistory(owner,daybook)).history.length,1);
  const backup=await json(await exports.GET(req('/api/hub/export',{user:owner})));
  assert.deepEqual(backup.modules.find(m=>m.moduleId===daybook).values,saved.values);
  assert.equal((await server.readState('another-account',daybook)).revision,0);
});

test('calendar batch rejects malformed, out-of-scope and partially matching requests without overwriting an old ID',async()=>{
  const owner='calendar-boundaries';
  await json(await schedule(null,0),401);
  await json(await schedule(owner,0,agenda,{origin:'https://other.test'}),403);
  await json(await schedule(owner,0,agenda,{'x-hub-user-id':'someone-else'}),401);
  for(const query of ['?history=1','?revision=1']) await json(await schedule(owner,0,agenda,{},query),400);
  for(const input of [[],[agenda[0]],[agenda[0],agenda[0]],Array.from({length:13},(_,i)=>({...agenda[0],id:String(i)})),
    ...[{date:'2027-02-29'},{id:' '},{title:' '},{title:'a'.repeat(121)}].map(patch=>[agenda[0],{...agenda[1],...patch}])]) {
    await json(await schedule(owner,0,input),400);
  }
  assert.equal((await server.readState(owner,daybook)).revision,0);
  const saved=await json(await schedule(owner,0));
  for (const patch of [{title:'改写'},{id:'new'},{date:'2027-02-01'}]) {
    await json(await schedule(owner,1,[agenda[0],{...agenda[1],...patch}]),422);
    assert.deepEqual(await server.readState(owner,daybook),saved);
  }
});

test('calendar batch race gives one complete winner, never a mix',async()=>{
  const owner='calendar-race';
  const other=agenda.map(item=>({...item,id:'other-'+item.id}));
  // The fixture shares one SQLite connection. Serialize BEGIN/COMMIT, not the two stale reads.
  const db=globalThis.__hubTestEnv.DB;
  const original=db.batch;
  let tx=Promise.resolve(),attempts=0,replies;
  db.batch=statements=>{
    attempts++;
    tx=tx.then(()=>original(statements));
    return tx;
  };
  try {
    replies=await Promise.all([schedule(owner,0),schedule(owner,0,other)]);
  } finally {
    db.batch=original;
  }
  assert.equal(attempts,2);
  assert.deepEqual(replies.map(r=>r.status).sort(),[200,409]);
  const saved=await server.readState(owner,daybook);
  assert.equal(saved.revision,1);
  const rows=Object.keys(saved.values).filter(k=>k.startsWith('month:')).sort()
    .flatMap(k=>JSON.parse(saved.values[k]).plans);
  assert.deepEqual(rows.map(r=>r.id),(replies[0].ok?agenda:other).map(r=>r.id));
  assert.deepEqual((await replies.find(r=>!r.ok).json()).current,saved);
});

test('calendar batch transaction rolls back both history and values on failed update',async()=>{
  const owner='calendar-rollback';
  const before=await server.writeState(owner,daybook,{expectedRevision:0,values:{other:'kept'}});
  sqlite.exec(`CREATE TRIGGER fail_daybook BEFORE UPDATE ON hub_states WHEN OLD.owner_id='calendar-rollback'
    BEGIN SELECT RAISE(ABORT,'synthetic write fault'); END;`);
  try {
    await json(await schedule(owner,1),500);
    assert.deepEqual(await server.readState(owner,daybook),before);
    assert.equal((await server.stateHistory(owner,daybook)).history.length,0);
  } finally {
    sqlite.exec('DROP TRIGGER fail_daybook');
  }
  assert.equal((await json(await schedule(owner,1))).revision,2);
});

for (const engine of ['sqlite','postgres-adapter']) {
  test(engine+': calendar recheck reads one private snapshot only when the revision changes',async t=>{
    const owner=engine+'-recheck';
    const {GET}=await route('calendar');
    const check=(revision,user=owner,headers={},query='')=>GET(req('/api/hub/calendar'+query,{
      user,headers:{'x-hub-calendar-revision':String(revision),...headers},
    }));
    const large={schemaVersion:'1'};
    for(let i=1;i<=3;++i)large['month:2027-0'+i]=JSON.stringify({plans:[],records:[],text:'A'.repeat(470000)});
    await server.writeState(owner,daybook,{expectedRevision:0,values:large});
    const saved=await server.writeState(owner,daybook,{expectedRevision:1,values:{...large,more:'B'}});
    await server.writeState(owner+'-other',daybook,{expectedRevision:0,values:{other:'private'}});
    await server.writeState(owner,'hub-preferences',{expectedRevision:0,values:{other:'app'}});
    const history=await server.stateHistory(owner,daybook);
    if(engine==='postgres-adapter')await usePostgresAdapter(t);
    for(const [known,who] of [[0,owner+'-empty'],[2,owner],[1,owner+'-other']]){
      const same=await check(known,who);
      assert.equal(same.status,204);
      assert.equal(same.headers.get('cache-control'),'private, no-store');
      assert.equal((await same.arrayBuffer()).byteLength,0);
    }
    const changed=await check(1);
    assert.equal(changed.headers.get('cache-control'),'private, no-store');
    assert.deepEqual(await json(changed),saved);
    assert.deepEqual((await json(await check(0,owner+'-other'))).values,{other:'private'});
    await json(await check(3),409);
    await json(await check(0,null),401);
    await json(await check(1,owner,{'x-hub-user-id':owner+'-other'}),401);
    await json(await check(1,owner,{},'?revision=1'),400);
    await json(await GET(req('/api/hub/calendar',{user:owner})),400);
    const missing=req('/api/hub/calendar',{user:owner,headers:{'x-hub-calendar-revision':'2'}});
    missing.headers.delete('x-hub-user-id');
    await json(await GET(missing),400);
    for(const value of ['','1.5','1,2','-1','1e0','02','9007199254740992'])await json(await check(value),400);
    assert.deepEqual(await server.stateHistory(owner,daybook),history);
  });
}

const scheduleFixture=()=>{
  const date='2097-01-01';
  const fixed={id:'appointment',date,title:'09:45–10:30 门诊',priority:'high',note:'区号 610',status:'todo'};
  const pending=[
    {id:'script',date,title:'写开场45分钟',status:'todo',note:'仅保存在日历',createdAt:'2096-11-01T01:02:03Z',tag:{color:'silver'}},
    {id:'reply',date,title:'回访',status:'todo',extra:true},
    {id:'print',date,title:'上午装订 15 分钟',status:'todo',note:''},
  ];
  const plans=[fixed,...pending,
    {id:'talk',date,title:'11:15–12:00 演示',status:'in_progress'},
    {id:'done',date,title:'14:15–14:30 包裹',status:'done',completedAt:'2097-01-01T06:22:00Z'}];
  const values={
    schemaVersion:'1',external:'preserve',
    'month:2096-12':JSON.stringify({plans:[{id:'night',date:'2096-12-31',title:'21:00–次日09:20 看护',status:'todo'}]}),
    'month:2097-01':JSON.stringify({tag:'keep',plans,records:[{id:'r',date,title:'当天工作纪要'}]}),
  };
  const slots=[
    {id:'script',start:'10:30',end:'11:15'},
    {id:'reply',start:'14:30',end:'15:00'},
    {id:'print',start:'09:30',end:'09:45'},
  ];
  return {date,plans,values,op:{type:'schedule-day',direction:'assign',date,duration:30,slots}};
};

async function scheduleDay(user,expectedRevision,operation,headers={}) {
  const {PATCH}=await route('calendar');
  return PATCH(req('/api/hub/calendar',{user,headers,method:'PATCH',body:{expectedRevision,operation}}));
}

test('one calendar revision assigns existing IDs and a separate, verified undo restores those titles only',async()=>{
  const owner='desk-schedule';
  const {values,op,plans}=scheduleFixture();
  const before=await server.writeState(owner,daybook,{expectedRevision:0,values});
  const saved=await json(await scheduleDay(owner,1,op));
  assert.equal(saved.revision,2);
  assert.equal(saved.values.external,values.external);
  assert.equal(saved.values['month:2096-12'],values['month:2096-12']);
  const updated=JSON.parse(saved.values['month:2097-01']);
  assert.equal(updated.tag,'keep');
  assert.deepEqual(updated.records,JSON.parse(values['month:2097-01']).records);
  assert.deepEqual(updated.plans,plans.map(plan=>{
    const slot=op.slots.find(s=>s.id===plan.id);
    if(!slot)return plan;
    const entry=updated.plans.find(row=>row.id===plan.id);
    assert.ok(Number.isFinite(Date.parse(entry.updatedAt)));
    return {...plan,title:slot.start+'–'+slot.end+' '+plan.title,updatedAt:entry.updatedAt};
  }));
  assert.deepEqual(await server.readStateRevision(owner,daybook,1),before);
  assert.deepEqual((await json(await scheduleDay(owner,1,op),409)).current,saved);
  await json(await scheduleDay(owner,2,op),422);
  const undo={...op,direction:'undo'};
  await json(await scheduleDay(owner,2,{...undo,slots:op.slots.slice(1)}),422);
  await json(await scheduleDay(owner,2,{...undo,slots:op.slots.map(s=>s.id==='reply'?{...s,end:'15:30'}:s)}),422);
  assert.deepEqual(await server.readState(owner,daybook),saved);
  const restored=await json(await scheduleDay(owner,2,undo));
  assert.equal(restored.revision,3);
  assert.deepEqual(JSON.parse(restored.values['month:2097-01']).plans.map(plan=>{
    delete plan.updatedAt;
    return plan;
  }),plans);
  assert.deepEqual(await server.readStateRevision(owner,daybook,2),saved);
  assert.deepEqual((await json(await scheduleDay(owner,2,undo),409)).current,restored);
  await json(await scheduleDay(owner,3,undo),422);
  assert.deepEqual(await server.readState(owner,daybook),restored);
});

test('the calendar refuses unknown, overlapping, tampered or cross-owner day suggestions as a unit',async()=>{
  const owner='desk-atomic';
  const {op,values}=scheduleFixture();
  const base=await server.writeState(owner,daybook,{expectedRevision:0,values});
  const [first,...tail]=op.slots;
  await json(await scheduleDay(null,1,op),401);
  await json(await scheduleDay(owner,1,op,{'x-hub-user-id':'not-you'}),401);
  await json(await scheduleDay(owner,1,op,{origin:'https://somewhere.invalid'}),403);
  await json(await scheduleDay('other-desk-owner',0,op),422);
  assert.equal((await server.readState('other-desk-owner',daybook)).revision,0);
  for(const bad of [
    {...op,owner:'not-you'},{...op,date:'2097-02-31'},{...op,duration:0},{...op,duration:31},
    {...op,direction:'overwrite'},{...op,slots:[]},{...op,slots:Array.from({length:13},(_,i)=>({...first,id:String(i)}))},
    {...op,slots:[first,first]},{...op,slots:[{...first,start:'9:30'}]},
    {...op,slots:[{...first,end:'25:00'}]},{...op,slots:[{...first,title:'伪造',note:'x'}]},
  ])await json(await scheduleDay(owner,1,bad),400);
  for(const slots of [tail,[{...first,start:'09:00'},...tail],[{...first,start:'10:00'},...tail],
    [{...first,end:'12:30'},...tail],[{...first,id:'unknown'},...tail],
    [{...first,id:'appointment'},...tail],[{...first,id:'done'},...tail],[{...first,id:'talk'},...tail]]) {
    await json(await scheduleDay(owner,1,{...op,slots}),422);
  }
  await json(await scheduleDay(owner,1,{...op,duration:45}),422);
  await json(await scheduleDay(owner,1,{...op,date:'2097-01-02'}),422);
  await json(await scheduleDay(owner,1,{...op,date:'1999-12-31'}),422);
  assert.deepEqual(await server.readState(owner,daybook),base);
});

test('undo cannot strip an unrelated fixed slot after another revision or a changed note',async()=>{
  const owner='desk-adjusted';
  const {op,values}=scheduleFixture();
  await server.writeState(owner,daybook,{expectedRevision:0,values});
  const saved=await json(await scheduleDay(owner,1,op));
  const bucket=JSON.parse(saved.values['month:2097-01']);
  bucket.plans.find(row=>row.id==='reply').note='已调整';
  const changed=await server.writeState(owner,daybook,{expectedRevision:2,
    values:{...saved.values,'month:2097-01':JSON.stringify(bucket)}});
  const undo={...op,direction:'undo'};
  assert.deepEqual((await json(await scheduleDay(owner,2,undo),409)).current,changed);
  await json(await scheduleDay(owner,3,undo),422);
  assert.deepEqual(await server.readState(owner,daybook),changed);
});
