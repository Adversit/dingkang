import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(`
CREATE TABLE hub_states(owner_id TEXT NOT NULL,module_id TEXT NOT NULL,values_json TEXT NOT NULL,revision INTEGER NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(owner_id,module_id));
CREATE TABLE hub_state_versions(owner_id TEXT NOT NULL,module_id TEXT NOT NULL,revision INTEGER NOT NULL,values_json TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(owner_id,module_id,revision));
CREATE TABLE hub_files(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,module_id TEXT NOT NULL,object_key TEXT NOT NULL UNIQUE,name TEXT NOT NULL,mime_type TEXT NOT NULL,size INTEGER NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE campus_sessions(id TEXT PRIMARY KEY,secret_hash TEXT NOT NULL,owner_id TEXT,nickname TEXT NOT NULL,appearance TEXT NOT NULL,created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL);
`);

function statement(sql, args = []) {
  return {
    bind(...values) { return statement(sql, values); },
    async first() { return sqlite.prepare(sql).get(...args) || null; },
    async all() { return { results: sqlite.prepare(sql).all(...args), success: true, meta: { changes: 0 } }; },
    run() { const result = sqlite.prepare(sql).run(...args); return { results: [], success: true, meta: { changes: Number(result.changes) } }; },
  };
}

globalThis.__gamesTestEnv = {
  DB: {
    prepare: statement,
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        // A single SQLite connection completes each transaction before accepting the next batch.
        const results = statements.map(item => item.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  },
  BUCKET: { async put() {}, async get() { return null; }, async delete() {}, async head() { return null; } },
};

function moduleUrl(source) {
  return 'data:text/javascript;base64,' + Buffer.from(
    ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText,
  ).toString('base64');
}

const serverSource = fs.readFileSync(path.join(root, 'lib/hub/server.ts'), 'utf8')
  .replace("import { env } from 'cloudflare:workers';", 'const env = globalThis.__gamesTestEnv;')
  .replaceAll("'./state-contract'", JSON.stringify(new URL('../lib/hub/state-contract.ts', import.meta.url).href))
  .replaceAll("'./state-modules'", JSON.stringify(new URL('../lib/hub/state-modules.ts', import.meta.url).href));
const serverUrl = moduleUrl(serverSource);

const catalogUrl = new URL('../lib/hub/catalog.ts', import.meta.url).href;
const themeUrl = new URL('../lib/hub/theme.ts', import.meta.url).href;
const campusProtocolUrl = new URL('../lib/campus/protocol.ts', import.meta.url).href;
const campusInteriorUrl = new URL('../public/apps/jlu-campus/interior-layout.js', import.meta.url).href;
const campusCollisionUrl = new URL('../lib/campus/collision-data.json', import.meta.url).href;
const campusServerSource = fs.readFileSync(path.join(root, 'lib/campus/server.ts'), 'utf8')
  .replace("import collisionData from './collision-data.json';", `import collisionData from ${JSON.stringify(campusCollisionUrl)} with { type: 'json' };`)
  .replace("import type { CampusId, CampusPlayer, CampusSnapshot, CampusRoom, CampusMessage } from './protocol';", `import type { CampusId, CampusPlayer, CampusSnapshot, CampusRoom, CampusMessage } from ${JSON.stringify(campusProtocolUrl)};`)
  .replace("from '../../public/apps/jlu-campus/interior-layout.js';", `from ${JSON.stringify(campusInteriorUrl)};`);
const campusServerUrl = moduleUrl(campusServerSource);

const gameCatalogUrl = moduleUrl(fs.readFileSync(path.join(root, 'lib/hub/game-catalog.ts'), 'utf8')
  .replaceAll("'./catalog'", JSON.stringify(catalogUrl))
  .replaceAll("'./theme'", JSON.stringify(themeUrl)));
const stateRouteUrl = moduleUrl(fs.readFileSync(path.join(root, 'lib/hub/state-route.ts'), 'utf8')
  .replaceAll("'./server'", JSON.stringify(serverUrl))
  .replaceAll("'./catalog'", JSON.stringify(catalogUrl)));

function route(relative) {
  return import(moduleUrl(fs.readFileSync(path.join(root, 'app/api', relative, 'route.ts'), 'utf8')
    .replaceAll("'@/lib/hub/catalog'", JSON.stringify(catalogUrl))
    .replaceAll("'@/lib/hub/server'", JSON.stringify(serverUrl))
    .replaceAll("'@/lib/hub/state-route'", JSON.stringify(stateRouteUrl))
    .replaceAll("'@/lib/hub/game-catalog'", JSON.stringify(gameCatalogUrl))));
}

const gamesRoute = await route('games');
const catalogRoute = await route('hub/catalog');
const gameStateRoute = await route('games/[gameId]/state');
const hubStateRoute = await route('hub/state/[moduleId]');

const campusAliasRoute = await import(moduleUrl(
  fs.readFileSync(path.join(root, 'app/api/games/jlu-campus/[...path]/route.ts'), 'utf8')
    .replace("import { env } from 'cloudflare:workers';", 'const env = globalThis.__gamesTestEnv;')
    .replaceAll("'@/lib/campus/server'", JSON.stringify(campusServerUrl)),
));

const origin = 'https://hub.test';
function makeReq(url, { user = 'alice', method = 'GET', body } = {}) {
  const headers = {
    ...(user ? { 'oai-authenticated-user-id': user, 'oai-authenticated-user-email': `${user}@test.invalid`, 'x-hub-user-id': user } : {}),
    ...(['POST', 'PUT', 'DELETE'].includes(method) ? { origin } : {}),
    ...(body ? { 'content-type': 'application/json' } : {}),
  };
  return new Request(origin + url, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
}

test('the public workspace catalog preserves legacy deep links and does not vary by account', async () => {
  const {modules} = await import(catalogUrl);
  const data = await (await catalogRoute.GET(makeReq('/api/hub/catalog', { user: null }))).json();
  assert.deepEqual(data, await (await catalogRoute.GET(makeReq('/api/hub/catalog'))).json());
  assert.deepEqual(Object.keys(data).sort(), ['modules', 'showcases', 'spaces']);
  assert.deepEqual(data.showcases, [
    {id:'lantern',name:'潮汐灯港',space:'play',path:'/?space=play&demo=lantern'},
    {id:'tide',name:'潮汐剧场',space:'play',path:'/?space=play&demo=tide'},
    {id:'bloom',name:'光蝶星云',space:'play',path:'/?space=play&demo=bloom'},
    {id:'astra',name:'Astra 万花琴',space:'play',path:'/?space=play&demo=astra'},
    {id:'porcelain',name:'音乐瓷',space:'play',path:'/?space=play&demo=porcelain'},
    {id:'music-box',name:'手摇八音盒',space:'play',path:'/?space=play&demo=music-box'},
  ]);
  assert.deepEqual(data.spaces, [
    {id: 'personal', name: '个人管理'},
    {id: 'portfolio', name: '技术作品集'},
    {id: 'play', name: '游戏与 Demo'},
  ]);
  const publicFields = new Set(['id', 'name', 'space', 'category', 'path', 'icon', 'color', 'subtitle', 'description', 'archived', 'archiveNote']);
  assert.equal(new Set(data.modules.map(item => item.id)).size, modules.length);
  assert.deepEqual(data.modules.map(item => item.path), modules.map(item => item.path));
  assert.deepEqual(data.modules.filter(item => item.archived).map(item => item.id).sort(),
    ['ai-dev-collaboration-workbench', 'aipm-studio-dk', 'cloudrush-runner', 'moonlit-immortal-chronicle', 'roommate-housekeeper', 'yourwar-battle-forge', 'yunque-sanguo']);
  for (const item of data.modules) {
    assert.ok(Object.keys(item).every(key => publicFields.has(key)));
    assert.ok(data.spaces.some(space => space.id === item.space));
    assert.match(item.path, /^\/(?:apps|m)\//);
    if (item.category === 'games') assert.equal(item.space, 'play');
  }
  for (const id of ['wandeng-evening', 'roommate-housekeeper']) {
    assert.equal(data.modules.find(item => item.id === id)?.space, 'personal');
  }
  for (const id of ['zhiliu-radar', 'zhizheng-research', 'agent-architecture-journey', 'evopm-workbench', 'novel-studio']) {
    assert.equal(data.modules.find(item => item.id === id)?.space, 'portfolio');
  }
});

test('GET /api/games returns all registered games from catalog.ts', async () => {
  const res = await gamesRoute.GET();
  assert.equal(res.status, 200);
  const data = await res.json();
  const { modules } = await import(catalogUrl);
  assert.equal(data.games.length, 9);
  assert.deepEqual(data.games.filter(g=>!g.archived).map(g=>g.id).sort(),
    ['jlu-campus','mistbound-letters','pocket-arcade-ten','starfall-creature-isles','xilizhuang-koutou']);
  assert.ok(data.games.every(game => game.space === 'play'));
  assert.deepEqual(data.games.map(game => game.id), modules.filter(item => item.category === 'games').map(item => item.id));
  const hometown = data.games.find(game => game.id === 'xilizhuang-koutou');
  assert.equal(hometown.path, '/apps/xilizhuang-koutou/index.html');
  assert.equal(hometown.capabilities.stateEndpoint, '/api/games/xilizhuang-koutou/state');
  const campus = data.games.find(g => g.id === 'jlu-campus');
  assert.equal(campus.capabilities.multiplayer, true);
  assert.equal(campus.capabilities.campusApiPrefix, '/api/games/jlu-campus');
  const sanguo = data.games.find(g => g.id === 'yunque-sanguo');
  assert.equal(sanguo.capabilities.stateEndpoint, '/api/games/yunque-sanguo/state');
});

test('GET/PUT /api/games/:gameId/state shares exact storage with /api/hub/state/:moduleId', async () => {
  const putRes = await gameStateRoute.PUT(
    makeReq('/api/games/yunque-sanguo/state', {
      method: 'PUT',
      body: { values: { 'yunque-sanguo-v2': '{"gold":500}' }, expectedRevision: 0 },
    }),
    { params: Promise.resolve({ gameId: 'yunque-sanguo' }) },
  );
  assert.equal(putRes.status, 200);
  const saved = await putRes.json();
  assert.equal(saved.revision, 1);

  // Read from legacy /api/hub/state/:moduleId for the same account
  const legacyGet = await hubStateRoute.GET(
    makeReq('/api/hub/state/yunque-sanguo'),
    { params: Promise.resolve({ moduleId: 'yunque-sanguo' }) },
  );
  assert.equal(legacyGet.status, 200);
  const legacyData = await legacyGet.json();
  assert.equal(legacyData.revision, 1);
  assert.equal(legacyData.values['yunque-sanguo-v2'], '{"gold":500}');

  // Account isolation: bob sees revision 0
  const bobGet = await gameStateRoute.GET(
    makeReq('/api/games/yunque-sanguo/state', { user: 'bob' }),
    { params: Promise.resolve({ gameId: 'yunque-sanguo' }) },
  );
  assert.equal((await bobGet.json()).revision, 0);

  // jlu-campus rejects /state
  const campusStateRes = await gameStateRoute.GET(
    makeReq('/api/games/jlu-campus/state'),
    { params: Promise.resolve({ gameId: 'jlu-campus' }) },
  );
  assert.equal(campusStateRes.status, 400);
});

test('hometown progress belongs to the authenticated account and keeps the winning revision', async () => {
  const gameId = 'xilizhuang-koutou';
  const url = '/api/games/' + gameId + '/state';
  const context = { params: Promise.resolve({ gameId }) };
  const values = { 'xilizhuang-koutou.v1': JSON.stringify({ pages: [{ id: 'village', choice: 'light' }] }) };
  const saved = await gameStateRoute.PUT(makeReq(url, { method: 'PUT', body: { expectedRevision: 0, values } }), context);
  assert.equal(saved.status, 200);
  const other = await gameStateRoute.GET(makeReq(url, { user: 'bob' }), context);
  assert.equal(other.status, 200);
  assert.deepEqual((await other.json()).values, {});
  const stale = await gameStateRoute.PUT(makeReq(url, { method: 'PUT', body: { expectedRevision: 0, values: {} } }), context);
  assert.equal(stale.status, 409);
  const current = await gameStateRoute.GET(makeReq(url), context);
  assert.deepEqual((await current.json()).values, values);
});

test('/api/games/jlu-campus/health delegates to campus handler', async () => {
  const res = await campusAliasRoute.GET(makeReq('/api/games/jlu-campus/health', { user: null }));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.httpSync, true);
});

test('both state routes enforce the same user, origin, limits, history and stale-write boundaries', async () => {
  const id = 'pocket-arcade-ten';
  const aliases = [
    [gameStateRoute, '/api/games/' + id + '/state', {params: Promise.resolve({gameId: id})}],
    [hubStateRoute, '/api/hub/state/' + id, {params: Promise.resolve({moduleId: id})}],
  ];
  const payload = (expectedRevision, value) => ({method: 'PUT', body: {expectedRevision, values: {save: value}}});
  let winningCopy;
  for (const [index, [route, path, context]] of aliases.entries()) {
    const response = await route.PUT(makeReq(path, payload(index, 'v' + (index + 1))), context);
    assert.equal(response.status, 200);
    winningCopy = await response.json();
  }
  for (const [route, path, context] of aliases) {
    assert.equal((await route.GET(makeReq(path, {user: null}), context)).status, 401);
    const switched = makeReq(path, payload(2, 'disallow'));
    switched.headers.set('X-Hub-User-Id', 'bob');
    assert.equal((await route.PUT(switched, context)).status, 401);
    const crossOrigin = makeReq(path, payload(2, 'disallow'));
    crossOrigin.headers.set('origin', 'https://other.test');
    assert.equal((await route.PUT(crossOrigin, context)).status, 403);
    for (const revision of ['', '-1', '1.5', '9007199254740992']) {
      assert.equal((await route.GET(makeReq(path + '?revision=' + revision), context)).status, 400);
    }
    assert.equal((await route.PUT(makeReq(path, {method: 'PUT'}), context)).status, 400);
    assert.equal((await route.PUT(makeReq(path, payload(2, 1)), context)).status, 400);
    assert.equal((await route.PUT(makeReq(path, payload(2, '汉'.repeat(175000))), context)).status, 413);
    const stale = await route.PUT(makeReq(path, payload(1, 'disallow')), context);
    assert.equal(stale.status, 409);
    assert.deepEqual((await stale.json()).current, winningCopy);
    const {history, revision} = await (await route.GET(makeReq(path + '?history=1'), context)).json();
    assert.equal(revision, 2);
    assert.deepEqual(history.map(entry => entry.revision), [1]);
    assert.equal((await (await route.GET(makeReq(path + '?revision=1'), context)).json()).values.save, 'v1');
    assert.deepEqual(await (await route.GET(makeReq(path), context)).json(), winningCopy);
  }
  for (const [gameId, expected] of [['wandeng-evening', 404], ['hub-preferences', 404], ['unknown', 404], ['jlu-campus', 400]]) {
    const context = {params: Promise.resolve({gameId})};
    const path = '/api/games/' + gameId + '/state?moduleId=' + id;
    assert.equal((await gameStateRoute.GET(makeReq(path), context)).status, expected);
    assert.equal((await gameStateRoute.PUT(makeReq(path, payload(0, 'test')), context)).status, expected);
  }
});

test('state aliases reject ambiguous selectors and never write through a historical URL', async () => {
  const id = 'mistbound-letters';
  for (const [route, path, params] of [
    [gameStateRoute, '/api/games/' + id + '/state', {gameId: id}],
    [hubStateRoute, '/api/hub/state/' + id, {moduleId: id}],
  ]) {
    const context = {params: Promise.resolve(params)};
    for (const query of ['history=', 'history=2', 'history=1&revision=0', 'history=1&history=1', 'revision=0&revision=1']) {
      assert.equal((await route.GET(makeReq(path + '?' + query), context)).status, 400, query);
    }
    for (const query of ['history=1', 'revision=0']) {
      const req = makeReq(path + '?' + query, {method: 'PUT', body: {expectedRevision: 0, values: {save: 'invalid'}}});
      assert.equal((await route.PUT(req, context)).status, 400, query);
    }
    assert.equal((await (await route.GET(makeReq(path), context)).json()).revision, 0);
  }
});

test('two aliases racing to save and restoring an old version keep each account private', async () => {
  const id = 'cloudrush-runner';
  const gamePath = '/api/games/' + id + '/state', hubPath = '/api/hub/state/' + id;
  const game = {params: Promise.resolve({gameId: id})}, hub = {params: Promise.resolve({moduleId: id})};
  const put = (path, expectedRevision, values, user) => makeReq(path, {method: 'PUT', user, body: {expectedRevision, values}});
  const original = {save: 'first', legacy: '{"custom":1}'};
  assert.equal((await hubStateRoute.PUT(put(hubPath, 0, original), hub)).status, 200);
  const responses = await Promise.all([
    gameStateRoute.PUT(put(gamePath, 1, {save: 'game'}), game),
    hubStateRoute.PUT(put(hubPath, 1, {save: 'hub'}), hub),
  ]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
  const winner = await responses.find(r => r.ok).json();
  assert.equal(winner.revision, 2);
  assert.deepEqual((await responses.find(r => !r.ok).json()).current, winner);
  const old = await (await gameStateRoute.GET(makeReq(gamePath + '?revision=1'), game)).json();
  assert.deepEqual(old.values, original);
  const restored = await hubStateRoute.PUT(put(hubPath, winner.revision, old.values), hub);
  assert.equal((await restored.json()).revision, 3);
  assert.deepEqual((await (await gameStateRoute.GET(makeReq(gamePath), game)).json()).values, original);
  assert.deepEqual(await (await hubStateRoute.GET(makeReq(hubPath + '?revision=2'), hub)).json(), winner);
  const other = {user: 'bob'};
  assert.equal((await gameStateRoute.GET(makeReq(gamePath + '?revision=1', other), game)).status, 404);
  assert.deepEqual(await (await hubStateRoute.GET(makeReq(hubPath + '?history=1', other), hub)).json(), {history: [], revision: 0});
  const stale = await gameStateRoute.PUT(put(gamePath, 3, original, 'bob'), game);
  assert.equal(stale.status, 409);
  assert.deepEqual((await stale.json()).current, {values: {}, revision: 0, updatedAt: null});
});
