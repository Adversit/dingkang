import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {NextRequest, NextResponse} from 'next/server.js';
import ts from 'typescript';
import {authFixture, member, origin, owner} from './helpers/workspace-auth.mjs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
function load(file, imports = {}) {
  const exports = {};
  const js = ts.transpileModule(read(file + '.ts'), {compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  }}).outputText;
  runInNewContext(js, {
    exports, Headers, URL, Response, TextDecoder, TextEncoder, ReadableStream,
    require(name) {
      assert.ok(name in imports, name);
      return imports[name];
    },
  }, {filename: file});
  return exports;
}

function handlers(sqlite) {
  const DB = {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      return {bind: (...args) => ({
        first: () => stmt.get(...args),
        all: () => ({results: stmt.all(...args)}),
        run: () => ({meta: stmt.run(...args)}),
      })};
    },
    batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const result = statements.map(stmt => stmt.run());
        sqlite.exec('COMMIT');
        return result;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const server = load('lib/hub/server', {
    'cloudflare:workers': {env: {DB}},
    './state-contract': load('lib/hub/state-contract'),
    './state-modules': load('lib/hub/state-modules'),
  });
  const state = load('lib/hub/state-route', {'./server': server, './catalog': load('lib/hub/catalog')});
  const imports = {'@/lib/hub/server': server, '@/lib/hub/state-route': state};
  const id = 'cloudrush-runner';
  return {
    session: ['/api/hub/session', load('app/api/hub/session/route', imports)],
    backup: ['/api/hub/export', load('app/api/hub/export/route', imports)],
    game: ['/api/games/' + id + '/state', load('app/api/games/[gameId]/state/route', imports), {gameId: id}],
    hub: ['/api/hub/state/' + id, load('app/api/hub/state/[moduleId]/route', imports), {moduleId: id}],
  };
}

function browser(user) {
  const auth = authFixture({user, chatgpt: true, env: {WORKSPACE_CHATGPT_MEMBERS: 'true'}});
  const {proxy} = load('proxy', {'next/server': {NextResponse}, '@/lib/platform/supabase-auth': auth.platform});
  return {
    async login() {
      if (user.id === owner.id) {
        assert.equal((await auth.post('signin', {email: user.email, password: 'test-only'})).status, 303);
      } else {
        assert.equal((await auth.post('chatgpt', {consent: 'link'})).status, 303);
        assert.equal((await auth.complete({code: 'test-only'})).status, 303);
      }
    },
    async logout() {
      assert.equal((await auth.post('signout')).status, 303);
    },
    async request([path, route, params], {hint, body, status = 200} = {}) {
      const url = origin + path, method = body ? 'PUT' : 'GET';
      const cookie = [...auth.entries.values()].map(c => c.name + '=' + c.value).join('; ');
      const headers = new Headers({cookie, origin});
      if (hint) headers.set('X-Hub-User-Id', hint);
      const response = await proxy(new NextRequest(url, {method, headers}));
      assert.equal(response.headers.get('x-middleware-next'), '1');
      const forwarded = new Headers();
      for (const name of response.headers.get('x-middleware-override-headers').split(',')) {
        forwarded.set(name, response.headers.get('x-middleware-request-' + name));
      }
      const request = new Request(url, {method, headers: forwarded, body: JSON.stringify(body)});
      const result = await route[method](request, {params: Promise.resolve(params)});
      assert.equal(result.status, status, method + ' ' + path);
      return result.json();
    },
  };
}

test('Supabase session cookies select separate owner and member saves after proxy, logout and re-entry', async t => {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  sqlite.exec(read('drizzle/0000_sad_lucky_pierre.sql'));
  const {session, game, hub, backup} = handlers(sqlite);
  const users = [owner, member(1), member(2)];
  const browsers = users.map(browser);
  for (const [i, client] of browsers.entries()) {
    assert.equal((await client.request(session)).authenticated, false);
    await client.request(game, {status: 401});
    await client.login();
    assert.equal((await client.request(session)).userId, users[i].id);
    assert.equal((await client.request(hub)).revision, 0);
    const body = {expectedRevision: 0, values: {save: 'private-' + i}};
    assert.equal((await client.request(game, {body})).revision, 1);
  }
  for (const [i, client] of browsers.entries()) {
    const stale = {hint: users[(i + 1) % users.length].id, status: 401};
    await client.request(backup, stale);
    await client.request(game, {...stale, body: {expectedRevision: 1, values: {save: 'wrong account'}}});
    const saved = await client.request(hub);
    assert.deepEqual(saved.values, {save: 'private-' + i});
    assert.deepEqual((await client.request(backup)).modules.map(m => m.values), [saved.values]);
    await client.logout();
    assert.equal((await client.request(session)).authenticated, false);
    await client.request(backup, {status: 401});
    await client.request(game, {status: 401});
    await client.login();
    assert.deepEqual(await client.request(game), saved);
  }
});
