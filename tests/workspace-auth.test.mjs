import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {authFixture, member, origin, owner} from './helpers/workspace-auth.mjs';
import {moduleSignInPath} from '../lib/hub/auth-path.ts';

const path = '/?space=play&app=yunque-sanguo&style=cozy#continue';
const credentials = {email: owner.email, password: 'test-only', return_to: path};
const consent = {consent: 'link', return_to: path};
const linked = {
  ...owner,
  identities: [{
    id: 'provider-owner', provider: 'custom:chatgpt', user_id: owner.id,
    identity_data: {email: owner.email, email_verified: true},
  }],
};

test('only local return targets survive normalization, including theme and fragment', () => {
  const {returnPath} = authFixture().login;
  for (const local of [path, '/feedback/review', '/m/evopm-workbench?view=roadmap', '/?space=play&demo=tide']) {
    assert.equal(returnPath(local), local);
  }
  for (const invalid of [
    null, '', '//other.test', 'https://other.test', '/\\other.test', '/a/..//other.test',
    '/a/../auth/workspace?return_to=/', '/callback', '/signin-with-chatgpt', '/signout-with-chatgpt',
    '/api/hub/session', '/\n/invalid[host', '/' + 'a'.repeat(2100),
  ]) assert.equal(returnPath(invalid), '/');
});

test('Sites-compatible module sign-in links preserve the workspace app on successful login', async () => {
  for (const id of ['wandeng-evening', 'zhizheng-research', 'zhiliu-radar', 'evopm-workbench', 'agent-architecture-journey']) {
    const alias = new URL(moduleSignInPath(id), origin);
    assert.equal(alias.pathname, '/signin-with-chatgpt');
    const return_to = alias.searchParams.get('return_to');
    assert.equal(return_to, '/?app=' + id);
    const a = authFixture();
    const signed = await a.post('signin', {...credentials, return_to});
    assert.equal(signed.status, 303);
    assert.equal(signed.headers.get('location'), return_to);
  }
});

test('legacy aliases use the incoming pathname when Next keeps the original URL after rewriting', async () => {
  const a = authFixture();
  const alias = action => new Request(origin + '/' + action + '-with-chatgpt?return_to=' + encodeURIComponent(path));
  assert.match(await (await a.route.GET(alias('signin'))).text(), /action="\/auth\/workspace\?action=signin"/);
  assert.equal((await a.route.GET(alias('signout'))).status, 303);
  await a.post('signin', credentials);
  assert.equal((await a.route.GET(alias('signin'))).headers.get('location'), path);
  const confirm = await a.route.GET(alias('signout'));
  assert.equal(confirm.status, 200);
  assert.match(await confirm.text(), /action="\/auth\/workspace\?action=signout"/);
  const signedOut = await a.post('signout', {return_to: path});
  assert.equal(signedOut.headers.get('location'), path);
  assert.equal(a.entries.has('workspace-auth'), false);
});

test('email sign-in stages cookies until owner verification and reuses existing sessions', async () => {
  const a = authFixture();
  const screen = await a.get('signin', path);
  assert.equal(screen.status, 200);
  assert.match(screen.headers.get('cache-control'), /no-store/);
  assert.equal(screen.headers.get('referrer-policy'), 'same-origin');
  const html = await screen.text();
  assert.match(html, /class="cozy"/);
  assert.match(html, /autocomplete="current-password"/);
  assert.doesNotMatch(html, /data-oai-siwc-button/);
  assert.equal(a.calls.length, 0);
  const signed = await a.post('signin', credentials);
  assert.equal(signed.status, 303);
  assert.equal(signed.headers.get('location'), path);
  const cookie = a.entries.get('workspace-auth');
  assert.ok(cookie.options.httpOnly);
  assert.ok(cookie.options.secure);
  assert.equal(cookie.options.sameSite, 'lax');
  assert.equal((await a.get('signin', path)).headers.get('location'), path);
  const confirm = await a.get('signout', path);
  assert.match(await confirm.text(), /确认退出/);
  const logout = await a.post('signout', {return_to: path});
  assert.equal(logout.headers.get('location'), path);
  assert.equal(a.calls.find(call => call.endpoint.endsWith('/logout')).query.get('scope'), 'local');
  assert.equal(a.entries.has('workspace-auth'), false);
  assert.equal((await a.get('signout', path)).headers.get('location'), path);
});

test('password errors and unverified or substituted accounts cannot emit session cookies', async () => {
  for (const options of [
    {tokenError: true}, {user: {...owner, email_confirmed_at: null}}, {user: {...owner, email: 'other@example.invalid'}},
    {chatgpt: true, user: {...owner, id: 'new-id'}},
  ]) {
    const a = authFixture(options);
    const response = await a.post('signin', credentials);
    assert.equal(response.status, 401);
    assert.equal(a.entries.size, 0);
    assert.doesNotMatch(await response.text(), /test-only|owner@example/);
  }
});

test('failed remote revocation still clears the local cookie and reports what could not be verified', async () => {
  const a = authFixture({logoutError: true});
  await a.post('signin', credentials);
  const response = await a.post('signout', {return_to: path});
  assert.equal(response.status, 503);
  assert.equal(a.entries.has('workspace-auth'), false);
  assert.match(await response.text(), /尚未确认撤销/);
});

test('Sites, cross-origin requests, invalid media and unconfigured OAuth never invoke a sign-in attempt', async () => {
  const sites = authFixture({env: {WORKSPACE_TARGET: 'sites'}});
  assert.equal((await sites.get('signin')).status, 404);
  assert.equal((await sites.post('signin', credentials)).status, 404);
  const a = authFixture();
  assert.equal((await a.post('signin', credentials, {origin: 'https://other.test'})).status, 403);
  assert.equal((await a.post('signin', credentials, {'content-type': 'text/plain'})).status, 415);
  assert.equal((await a.post('chatgpt', consent)).status, 400);
  assert.equal((await a.complete({code: 'ignored'})).status, 404);
  assert.equal(a.calls.length, 0);
  for (const env of [{WORKSPACE_OWNER_ID: ''}, {WORKSPACE_CHATGPT_CALLBACK_URL: 'https://other.test/auth/workspace/callback'}]) {
    const disabled = authFixture({chatgpt: true, env});
    assert.doesNotMatch(await (await disabled.get('signin')).text(), /data-oai-siwc-button/);
  }
});

test('ChatGPT authorization needs consent and PKCE; a verified identity returns to the original space once', async () => {
  const a = authFixture({chatgpt: true, user: linked});
  const screen = await a.get('signin', path);
  assert.match(await screen.text(), /data-oai-siwc-button/);
  assert.equal((await a.post('chatgpt')).status, 400);
  assert.equal(a.entries.size, 0);
  const start = await a.post('chatgpt', consent);
  assert.equal(start.status, 303);
  const target = new URL(start.headers.get('location'));
  assert.equal(target.origin + target.pathname, 'https://instance.test/auth/v1/authorize');
  assert.equal(target.searchParams.get('provider'), 'custom:chatgpt');
  assert.equal(target.searchParams.get('redirect_to'), origin + '/auth/workspace/callback');
  assert.equal(target.searchParams.get('code_challenge_method').toLowerCase(), 's256');
  assert.ok(a.entries.get('__Host-workspace-chatgpt-return').options.httpOnly);
  assert.equal(a.entries.has('workspace-auth'), false);
  const complete = await a.complete({code: 'returned-code', return_to: '//other.test'});
  assert.equal(complete.status, 303);
  assert.equal(complete.headers.get('location'), path);
  const exchange = a.calls.find(call => call.query.get('grant_type') === 'pkce');
  assert.equal(exchange.body.auth_code, 'returned-code');
  assert.equal(createHash('sha256').update(exchange.body.code_verifier).digest('base64url'), target.searchParams.get('code_challenge'));
  assert.ok(a.entries.has('workspace-auth'));
  assert.equal((await a.complete({code: 'replayed'})).status, 400);
});

test('ChatGPT cancellation, errors, wrong identity or editable profile claims do not activate sessions', async () => {
  const base = linked.identities[0];
  for (const [user, query, tokenError, status] of [
    [linked, {error: 'access_denied', error_description: 'sensitive'}, false, 400],
    [linked, {code: 'expired'}, true, 401],
    [owner, {code: 'test'}, false, 403],
    [{...linked, id: 'new-owner'}, {code: 'test'}, false, 403],
    [{...owner, user_metadata: base.identity_data}, {code: 'test'}, false, 403],
    [{...owner, identities: [{...base, identity_data: {email: owner.email, email_verified: 'true'}}]}, {code: 'test'}, false, 403],
    [{...owner, identities: [{...base, identity_data: {email: 'other@example.invalid', email_verified: true}}]}, {code: 'test'}, false, 403],
  ]) {
    const a = authFixture({chatgpt: true, user, tokenError});
    await a.post('chatgpt', consent);
    const result = await a.complete(query);
    assert.equal(result.status, status);
    assert.equal(a.entries.has('workspace-auth'), false);
    assert.doesNotMatch(await result.text(), /sensitive|owner@example/);
  }
});

const members = {WORKSPACE_CHATGPT_MEMBERS: 'true'};
test('each verified member signs in, resumes and signs out of a separate workspace', async () => {
  for (const user of [member(1), member(2), linked]) {
    const a = authFixture({chatgpt: true, env: members, user});
    const form = await (await a.get('signin', path)).text();
    assert.match(form, /自己的 ChatGPT/);
    assert.match(form, /站主邮箱/);
    assert.equal((await a.post('chatgpt', consent)).status, 303);
    const complete = await a.complete({code: 'one-use-code'});
    assert.equal(complete.status, 303);
    assert.equal(complete.headers.get('location'), path);
    assert.equal((await a.get('signin', path)).headers.get('location'), path);
    assert.equal((await a.get('signout', path)).status, 200);
    assert.equal((await a.post('signout', {return_to: path})).status, 303);
    assert.equal(a.entries.has('workspace-auth'), false);
  }
});

test('members cannot sign in with passwords, claim another account, or bypass the deployment gate', async () => {
  const valid = member(1), identity = valid.identities[0];
  const disabled = authFixture({chatgpt: true, user: valid});
  await disabled.post('chatgpt', consent);
  assert.equal((await disabled.complete({code: 'attempt'})).status, 403);
  const password = authFixture({chatgpt: true, env: members, user: valid});
  assert.equal((await password.post('signin', {...credentials, email: valid.email})).status, 401);
  assert.equal(password.calls.length, 0);
  for (const user of [
    {...valid, id: owner.id, identities: [{...identity, user_id: owner.id}]},
    {...valid, email: owner.email, identities: [{...identity, identity_data: {email: owner.email, email_verified: true}}]},
    {...valid, email_confirmed_at: null},
    {...valid, identities: [{...identity, id: ''}]},
    {...valid, identities: [{...identity, provider: 'email'}]},
    {...valid, identities: [{...identity, user_id: member(2).id}]},
    {...valid, identities: [identity, {...identity, provider: 'email'}]},
    {...valid, identities: [{...identity, identity_data: {email: valid.email, email_verified: 'true'}}]},
    {...valid, identities: [], user_metadata: {...identity.identity_data, role: 'owner'}},
  ]) {
    const a = authFixture({chatgpt: true, env: members, user});
    await a.post('chatgpt', consent);
    assert.equal((await a.complete({code: 'attempt'})).status, 403);
    assert.equal(a.entries.has('workspace-auth'), false);
  }
});

test('visitors see a clear boundary between an owner-only deployment and member access', async () => {
  const ordinary = authFixture();
  const form=await (await ordinary.get('signin',path)).text();
  assert.match(form,/<h1>站主登录<\/h1>/);
  assert.match(form,/访客可直接试玩/);
  assert.doesNotMatch(form,/data-oai-siwc-button/);
  const open = authFixture({chatgpt:true,env:members,user:member(2)});
  const publicLogin=await (await open.get('signin',path)).text();
  assert.match(publicLogin,/data-oai-siwc-button/);
  assert.doesNotMatch(publicLogin,/只开放站主登录/);
});
