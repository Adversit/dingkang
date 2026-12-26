import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {NextRequest, NextResponse} from 'next/server.js';
import ts from 'typescript';
import {authFixture, member, owner} from './helpers/workspace-auth.mjs';

const source = readFileSync(new URL('../proxy.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, {compilerOptions: {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
}}).outputText;
const ownerOnly = authFixture({chatgpt: true}).platform;
const members = authFixture({chatgpt: true, env: {WORKSPACE_CHATGPT_MEMBERS:'true'}}).platform;

// Use real Next middleware headers/cookies. The only substituted boundary is Supabase.
function sessionProbe(getUser, cookie = 'workspace-auth.0=part', path = '/api/hub/session', config = ownerOnly, method = 'GET') {
  const platform = {
    ...config,
    workspaceAuth: cookies => getUser ? {auth: {getUser: () => getUser(cookies)}} : null,
  };
  const exports = {};
  runInNewContext(code, {
    exports, Headers, Map, Response,
    require: specifier => {
      if (specifier === 'next/server') return {NextResponse};
      assert.equal(specifier, '@/lib/platform/supabase-auth');
      return platform;
    },
  });
  return exports.proxy(new NextRequest('https://workspace.test' + path, {
    method,
    headers: {cookie, 'oai-authenticated-user-id': 'forged', 'oai-authenticated-user-email': 'forged@test.invalid'},
  }));
}

test('session proxy allows anonymous access only for absent or expired credentials and strips unverified IDs', async () => {
  const signedOut = await sessionProbe(() => assert.fail('no cookie'), '');
  assert.equal(signedOut.headers.get('x-middleware-next'), '1');
  assert.equal(signedOut.headers.has('x-middleware-request-oai-authenticated-user-id'), false);
  for (const error of [
    {name: 'AuthSessionMissingError', status: 400},
    {name: 'AuthApiError', code: 'session_expired', status: 403},
    {name: 'AuthApiError', code: 'refresh_token_not_found', status: 400},
  ]) {
    const response = await sessionProbe(cookies => {
      cookies.setAll([{name: 'workspace-auth.0', value: '', options: {maxAge: 0}}]);
      return {data: {user: null}, error};
    });
    assert.equal(response.headers.get('x-middleware-next'), '1');
    assert.match(response.headers.get('set-cookie'), /Max-Age=0/i);
    assert.equal(response.headers.has('x-middleware-request-oai-authenticated-user-id'), false);
  }
});

test('a verifier outage must not look like logout to calendar, storage, game and file clients', async () => {
  for (const [method, path] of [
    ['GET','/api/hub/health'], ['GET','/api/hub/calendar'], ['PATCH','/api/hub/calendar'], ['GET','/api/hub/state/hub-workspace-calendar'],
    ['PUT','/api/hub/state/hub-preferences'], ['POST','/api/hub/import'], ['GET','/api/hub/export'],
    ['GET','/api/hub/files'], ['DELETE','/api/hub/files/8d4a1d78-c552-461b-9548-836420103570'],
    ['PUT','/api/games/cloudrush-runner/state'], ['GET','/api/m/wandeng-evening/state'], ['POST','/api/m/wandeng-evening/action'],
  ]) {
    for (const getUser of [
      null,
      () => {throw new TypeError('offline');},
      cookies => {
        cookies.setAll([{name:'workspace-auth.0',value:'',options:{maxAge:0}}]);
        return {data:{user:null},error:{name:'AuthApiError',status:503}};
      },
    ]) {
      const response = await sessionProbe(getUser, 'workspace-auth.0=part', path, members, method);
      assert.equal(response.status, 503, path);
      assert.match(response.headers.get('cache-control'), /no-store/);
      assert.equal(response.headers.has('set-cookie'), false);
      assert.equal(response.headers.has('x-middleware-next'), false);
      assert.equal(response.headers.has('x-workspace-login'), false);
    }
    const expired = await sessionProbe(cookies => {
      cookies.setAll([{name:'workspace-auth.0',value:'',options:{maxAge:0}}]);
      return {data:{user:null},error:{name:'AuthApiError',code:'session_expired',status:403}};
    }, 'workspace-auth.0=part', path, members, method);
    assert.match(expired.headers.get('set-cookie'), /Max-Age=0/i);
    const anonymous = await sessionProbe(() => assert.fail('no cookie'), '', path, members, method);
    for (const response of [expired, anonymous]) {
      assert.equal(response.headers.get('x-middleware-next'), '1');
      assert.equal(response.headers.has('x-middleware-request-oai-authenticated-user-id'), false);
    }
  }
});

test('a transient auth failure cannot start guest play or discard the account cookie', async () => {
  for (const getUser of [
    null,
    () => {throw new TypeError('offline');},
    () => ({data: {user: null}, error: {name: 'AuthRetryableFetchError', status: 0}}),
    () => ({data: {user: null}, error: {name: 'AuthApiError', status: 429}}),
    () => ({data: {user: null}, error: {name: 'AuthApiError', status: 503}}),
  ]) {
    const response = await sessionProbe(getUser);
    assert.equal(response.status, 503);
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.equal(response.headers.has('set-cookie'), false);
    assert.deepEqual(Object.keys(await response.json()), ['error']);
  }
});

test('the auth handler owns session lookup on canonical and legacy login routes', async () => {
  for (const path of ['/auth/workspace', '/signin-with-chatgpt', '/signout-with-chatgpt']) {
    const response = await sessionProbe(() => assert.fail('duplicate session probe'), 'workspace-auth=test', path);
    assert.equal(response.headers.get('x-middleware-next'), '1');
    assert.equal(response.headers.has('x-middleware-request-oai-authenticated-user-id'), false);
  }
});

test('only verified owner identity is forwarded, and the public catalog retains its own route', async () => {
  const user = owner;
  const authed = await sessionProbe(() => ({data: {user}, error: null}));
  assert.equal(authed.headers.get('x-middleware-request-oai-authenticated-user-id'), user.id);
  assert.equal(authed.headers.get('x-middleware-request-oai-authenticated-user-email'), user.email);
  const other = await sessionProbe(() => ({data: {user: {...user, id: 'other'}}, error: null}));
  assert.equal(other.headers.has('x-middleware-request-oai-authenticated-user-id'), false);
  const catalog = await sessionProbe(null, 'workspace-auth=x', '/api/hub/catalog');
  assert.equal(catalog.headers.get('x-middleware-next'), '1');
});

function access(user, path, method, config = members) {
  return sessionProbe(() => ({data:{user}, error:null}), 'workspace-auth=session', path, config, method);
}

test('member identity follows the verified account across personal routes and stops when the switch is off', async () => {
  for (const user of [member(1), member(2)]) {
    for (const [method, path] of [
      ['GET','/api/hub/session'], ['GET','/api/hub/health'], ['GET','/api/hub/calendar'], ['PATCH','/api/hub/calendar'],
      ['GET','/api/hub/state/hub-workspace-calendar?history=1'], ['PUT','/api/hub/state/hub-preferences'],
      ['GET','/api/games/pocket-arcade-ten/state'], ['PUT','/api/games/cloudrush-runner/state'],
      ['GET','/api/hub/files'], ['DELETE','/api/hub/files/8d4a1d78-c552-461b-9548-836420103570'],
      ['POST','/api/hub/import'], ['GET','/api/hub/export'], ['GET','/api/hub/feedback/session'],
      ['POST','/api/hub/feedback'], ['GET','/api/m/wandeng-evening/state'], ['POST','/api/m/wandeng-evening/action'],
      ['GET','/api/campus/profile'], ['POST','/api/games/jlu-campus/session'],
    ]) {
      const res = await access(user, path, method);
      assert.equal(res.headers.get('x-middleware-request-oai-authenticated-user-id'), user.id, path);
      assert.equal(res.headers.get('x-middleware-request-oai-authenticated-user-email'), user.email);
    }
    const disabled = await access(user, '/api/hub/session', 'GET', ownerOnly);
    assert.equal(disabled.headers.has('x-middleware-request-oai-authenticated-user-id'), false);
  }
});

test('only the owner reaches private administration and services billed to the site', async () => {
  for (const path of [
    '/api/hub/feedback/review','/api/hub/feedback/review/approved','/api/hub/recommend','/api/hub/admin-import',
    '/api/m/wandeng-evening/chat','/api/m/novel-studio/model-connection','/api/m/novel-studio/generate',
    '/api/m/zhizheng-research/ai','/api/m/evopm-workbench/workbench','/api/m/zhiliu-radar/service','/api/new-private-api',
  ]) {
    for (const method of ['GET','POST']) {
      const res = await access(member(1), path, method);
      assert.equal(res.status, 403, path);
      assert.equal(res.headers.has('x-middleware-next'), false);
      assert.match(res.headers.get('cache-control'), /no-store/);
      assert.doesNotMatch(await res.text(), /@|provider-subject/);
      const allowed = await access(owner, path, method);
      assert.equal(allowed.headers.get('x-middleware-request-oai-authenticated-user-id'), owner.id);
    }
  }
});

test('the sign-in hint is deployment-owned and only sent on session responses', async () => {
  const noLogin=()=>assert.fail('anonymous visit queried Supabase');
  const ownerHint=await sessionProbe(noLogin,'');
  assert.equal(ownerHint.headers.get('x-workspace-login'),'owner');
  const memberHint=await sessionProbe(noLogin,'','/api/hub/session',members);
  assert.equal(memberHint.headers.get('x-workspace-login'),'chatgpt');
  const unavailable=authFixture({chatgpt:true,env:{WORKSPACE_CHATGPT_MEMBERS:'true',WORKSPACE_CHATGPT_CALLBACK_URL:''}});
  const incomplete=await sessionProbe(noLogin,'','/api/hub/session',unavailable.platform);
  assert.equal(incomplete.headers.get('x-workspace-login'),'owner');
  assert.equal((await sessionProbe(noLogin,'','/api/hub/files')).headers.has('x-workspace-login'),false);
});

test('the public display skips the account lookup only for the bare exhibition document',async()=>{
  const verifyCookie=()=>{
    calls++;
    return {data:{user:null},error:null};
  };
  let calls=0;
  const cookie='workspace-auth.0=part';
  const view='?space=portfolio&view=show&work=hometown';
  const page=await sessionProbe(verifyCookie,cookie,'/'+view);
  assert.equal(calls,0);
  assert.equal(page.headers.has('x-middleware-request-oai-authenticated-user-id'),false);
  for(const path of ['/'+view+'&app=wandeng-evening','/?space=portfolio','/api/hub/session'+view,'/api/hub/files'+view]){
    await sessionProbe(verifyCookie,cookie,path);
  }
  assert.equal(calls,4);
});

test('a meeting invitation skips identity lookup without changing any calendar or nested route',async()=>{
  const cookie='workspace-auth.0=part';
  const res=await sessionProbe(()=>assert.fail('invitation contacted Supabase'),cookie,'/meet');
  assert.equal(res.status,200);
  for (const header of ['x-middleware-request-oai-authenticated-user-id','x-middleware-request-oai-authenticated-user-email','set-cookie']) {
    assert.equal(res.headers.has(header),false,header);
  }
  let calls=0;
  for(const path of ['/meet/other','/api/hub/calendar?from=/meet','/?space=personal']) {
    await sessionProbe(()=>{calls++;return {data:{user:null},error:null};},cookie,path);
  }
  assert.equal(calls,3);
});
