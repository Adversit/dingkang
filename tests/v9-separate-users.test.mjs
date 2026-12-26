/** Same cookie jar across actor changes. The provider and cookie jar live in the existing offline fixture. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {NextRequest,NextResponse} from 'next/server.js';
import ts from 'typescript';
import {authFixture,member,origin,owner} from './helpers/workspace-auth.mjs';

// Bind the same middleware and session handler as identity-isolation, without a persistent database.
function load(file, imports = {}) {
  const source=readFileSync(new URL('../'+file+'.ts',import.meta.url),'utf8');
  const exports={};
  const {outputText}=ts.transpileModule(source,{compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,
  }});
  runInNewContext(outputText,{
    exports,Headers,URL,Response,TextEncoder,
    require(name) { assert.ok(Object.hasOwn(imports,name),name); return imports[name]; },
  },{filename:file});
  return exports;
}

const hub=load('lib/hub/server',{
  'cloudflare:workers':{env:{}},
  './state-contract':load('lib/hub/state-contract'),
  './state-modules':load('lib/hub/state-modules'),
});
const session=load('app/api/hub/session/route',{'@/lib/hub/server':hub});
const members=[member(1),member(2)];
const callback='/auth/workspace/callback';
const preference='/api/hub/state/hub-preferences';

function workspace(enabled=true, initial=members[0]) {
  // Only the synthetic provider changes. No test operation sets a session cookie or forwarded identity.
  const principal={...initial};
  const auth=authFixture({chatgpt:enabled,user:principal,env:{WORKSPACE_CHATGPT_MEMBERS:String(enabled)}});
  const {proxy}=load('proxy',{'next/server':{NextResponse},'@/lib/platform/supabase-auth':auth.platform});
  async function probe(path='/api/hub/session') {
    const headers=new Headers({accept:'application/json'});
    const jar=[...auth.entries.values()].map(c=>c.name+'='+c.value).join('; ');
    if(jar)headers.set('cookie',jar);
    const result=await proxy(new NextRequest(origin+path,{headers}));
    if(result.status===403)return {status:403};
    assert.equal(result.headers.get('x-middleware-next'),'1');
    const forwarded=new Headers();
    for(const key of result.headers.get('x-middleware-override-headers').split(','))
      forwarded.set(key,result.headers.get('x-middleware-request-'+key));
    const req=new Request(origin+path,{headers:forwarded});
    if(path!=='/api/hub/session')return {userId:hub.userFromRequest(req)?.userId??null};
    const response=await session.GET(req);
    assert.equal(response.status,200);
    assert.match(response.headers.get('cache-control'),/no-store/);
    const data=await response.json();
    return {hint:result.headers.get('x-workspace-login'),data};
  }

  async function dispatch({op,path,actor,form}) {
    if(op==='members')return members.map(m=>m.id);
    if(op==='session') {
      const result=await probe();
      assert.notEqual(result.data.userId,owner.id);
      return result;
    }
    if(op==='screen') {
      const page=await auth.route.GET(new Request(origin+path));
      assert.equal(page.status,200);
      return {html:await page.text(),policy:page.headers.get('content-security-policy')};
    }
    if(op==='consent') {
      assert.equal((await probe()).data.authenticated,false);
      assert.ok(actor===0||actor===1);
      Object.assign(principal,members[actor]);
      const start=await auth.post('chatgpt',form);
      assert.equal(start.status,303);
      const url=new URL(start.headers.get('location'));
      assert.equal(url.origin+url.pathname,'https://instance.test/auth/v1/authorize');
      assert.equal(url.searchParams.get('redirect_to'),origin+callback);
      assert.equal(url.searchParams.get('provider'),'custom:chatgpt');
      assert.equal(url.searchParams.get('code_challenge_method').toLowerCase(),'s256');
      assert.equal((await probe()).data.authenticated,false);
      return {callback};
    }
    const response=op==='logout'?await auth.post('signout',form)
      :op==='cancel'?await auth.complete({error:'access_denied'})
      :op==='complete'?await auth.complete({code:'synthetic-response'}):null;
    assert.ok(response,'unknown fixture operation');
    return {status:response.status,location:response.headers.get('location')};
  }
  return {dispatch,probe,auth};
}

if(process.argv[2]==='--browser-fixture') {
  // Local stdin/stdout only. The browser never receives the SDK tokens or a remote URL.
  const {dispatch}=workspace();
  for await (const line of createInterface({input:process.stdin})) {
    process.stdout.write(JSON.stringify(await dispatch(JSON.parse(line)))+'\n');
  }
} else {
  test('one browser goes guest → A → guest → B → guest → A and keeps the correct route and privilege',async()=>{
    const {dispatch,probe}=workspace();
    for(const actor of [0,1,0]) {
      const back=actor===0?'/?app=xilizhuang-koutou&map=sandbox&style=classic':'/?space=personal&style=classic';
      const form={return_to:back};
      const guest=await probe();
      assert.equal(guest.hint,'chatgpt');
      assert.deepEqual(guest.data,{authenticated:false,userId:null,displayName:null});
      assert.equal((await probe(preference)).userId,null);
      await dispatch({op:'consent',actor,form:{...form,consent:'link'}});
      assert.deepEqual(await dispatch({op:'complete'}),{status:303,location:back});
      const active=(await probe()).data;
      assert.equal(active.authenticated,true);
      assert.equal(active.userId,members[actor].id);
      assert.equal((await probe(preference)).userId,active.userId);
      assert.deepEqual(await probe('/api/m/evopm-workbench/workbench'),{status:403});
      assert.deepEqual(await dispatch({op:'logout',form}),{status:303,location:back});
      assert.deepEqual(await probe(),guest);
    }
  });

  test('a signed-out owner leaves a guest session before a member uses that same browser',async()=>{
    const {auth,dispatch,probe}=workspace(true,owner);
    const back='/?space=personal';
    const form={return_to:back};
    const guest=await probe();
    assert.deepEqual(guest.data,{authenticated:false,userId:null,displayName:null});
    assert.equal((await auth.post('signin',{email:owner.email,password:'test-only',...form})).status,303);
    assert.equal((await probe()).data.userId,owner.id);
    assert.equal((await probe(preference)).userId,owner.id);
    assert.deepEqual(await dispatch({op:'logout',form}),{status:303,location:back});
    assert.deepEqual(await probe(),guest);
    assert.equal((await probe(preference)).userId,null);
    await dispatch({op:'consent',actor:1,form:{...form,consent:'link'}});
    assert.equal((await dispatch({op:'complete'})).status,303);
    assert.equal((await probe()).data.userId,members[1].id);
    assert.deepEqual(await probe('/api/m/evopm-workbench/workbench'),{status:403});
    assert.equal((await dispatch({op:'logout',form})).status,303);
    assert.deepEqual(await probe(),guest);
  });

  test('switching to B after a cancelled link does not resume A or grant an owner session',async()=>{
    const {dispatch,probe}=workspace();
    const form={consent:'link',return_to:'/?space=personal'};
    await dispatch({op:'consent',actor:0,form});
    assert.equal((await dispatch({op:'cancel'})).status,400);
    assert.equal((await probe()).data.userId,null);
    assert.equal((await dispatch({op:'complete'})).status,400);
    await dispatch({op:'consent',actor:1,form});
    assert.equal((await dispatch({op:'complete'})).status,303);
    assert.equal((await probe()).data.userId,members[1].id);
  });

  test('an owner-only sign-in prompt and both aliases leave the visitor anonymous',async()=>{
    const {dispatch,probe}=workspace(false);
    for(const path of ['/auth/workspace','/signin-with-chatgpt']) {
      const {html}=await dispatch({op:'screen',path});
      assert.match(html,/<h1>站主登录<\/h1>/);
      assert.doesNotMatch(html,/data-oai-siwc-button|owner@example/);
      assert.deepEqual(await probe(),{hint:'owner',data:{authenticated:false,userId:null,displayName:null}});
    }
  });
}
