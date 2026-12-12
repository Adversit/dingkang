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
const server = await import(serverUrl);
async function route(relative) {
  return import(moduleUrl(fs.readFileSync(path.join(root, 'app/api/hub', relative, 'route.ts'), 'utf8')
    .replaceAll("'@/lib/hub/state-route'", JSON.stringify(stateRouteUrl))
    .replaceAll("'@/lib/hub/server'", JSON.stringify(serverUrl))
    .replaceAll("'@/lib/hub/workspace-calendar'", JSON.stringify(calendarUrl))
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
