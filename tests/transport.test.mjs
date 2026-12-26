import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import pg from 'pg';
import * as zod from 'zod';
import * as calendar from '../lib/hub/workspace-calendar.ts';
import * as contract from '../lib/hub/state-contract.ts';
import * as modules from '../lib/hub/state-modules.ts';
import * as adapter from '../lib/platform/sqlite-query.ts';
import {hubRequest,readStateResponse,readBackupResponse} from '../lib/hub/transport.ts';

test('the deadline covers delayed headers and body, aborts once and ignores subsequent resolution',async t=>{
  for(const pending of ['headers','body']){
    let release,aborted=0,count=0;
    const gate=new Promise(resolve=>{release=resolve;});
    const fetch=t.mock.method(globalThis,'fetch',async (url,options)=>{
      options.signal.addEventListener('abort',()=>aborted++);
      if(pending==='headers')await gate;
      return {ok:true,json:async()=>{await gate;return {values:{},revision:1};}};
    });
    await assert.rejects(hubRequest('/unused',{method:'POST'},readStateResponse,25).then(()=>count++),/保存回执超时/);
    assert.equal(aborted,1);
    release();await new Promise(resolve=>setImmediate(resolve));
    assert.equal(count,0);assert.equal(fetch.mock.callCount(),1);
    fetch.mock.restore();
  }
});

test('state writes require the complete snapshot and expected next revision',async()=>{
  const write={values:{title:'ack',extra:'kept'},expectedRevision:3};
  for(const data of [null,{}, {revision:4}, {values:[],revision:4}, {values:{title:'ack'},revision:4},
    {values:{title:'',extra:'kept'},revision:4},{values:write.values,revision:6},{values:{key:4},revision:4}]){
    await assert.rejects(readStateResponse(Response.json(data),write),/回执/);
  }
  const saved={revision:4,values:{extra:'kept',title:'ack'}};
  assert.deepEqual(await readStateResponse(Response.json(saved),write),saved);
  await assert.rejects(readStateResponse(new Response(null,{status:409}),write),/另一处更新/);
  await assert.rejects(readStateResponse(new Response(null,{status:401}),write),/账号/);
});

test('only complete versioned exports are downloaded, including empty accounts',async()=>{
  for(const data of ['{}','<html>offline</html>','{"format":"dingkang-hub-state-backup","version":1,"modules":[']){
    await assert.rejects(readBackupResponse(new Response(data)));
  }
  const text=JSON.stringify({format:'dingkang-hub-state-backup',version:1,modules:[]});
  assert.equal(await (await readBackupResponse(new Response(text))).text(),text);
});

function load(path,imports){
  const source=readFileSync(new URL('../'+path+'.ts',import.meta.url),'utf8');
  const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  const exports={};
  Function('exports','require',js)(exports,name=>{assert.ok(Object.hasOwn(imports,name),name);return imports[name];});
  return exports;
}

test('calendar GET binds revision first through PostgresStatement, with owner and module isolation',async()=>{
  // Real adapter, no connection. Run its exact SQL and $n bindings against a private SQLite fixture.
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec('CREATE TABLE hub_states(owner_id TEXT,module_id TEXT,revision INTEGER,updated_at TEXT,values_json TEXT)');
  const id=calendar.WORKSPACE_CALENDAR_MODULE_ID;
  for(const [owner,module,rev] of [['A',id,4],['B',id,8],['A','hub-preferences',7]]){
    sqlite.prepare('INSERT INTO hub_states VALUES(?,?,?,?,?)').run(owner,module,rev,'now',JSON.stringify({owner,module}));
  }
  const results=[];
  const pool={async query({text,values}){
    assert.match(text,/CASE WHEN revision\s*>\s*\$1 THEN values_json END AS values_json/i);
    assert.match(text,/WHERE owner_id=\$2 AND module_id=\$3/i);
    const rows=sqlite.prepare(text).all({$1:values[0],$2:values[1],$3:values[2]});
    results.push({rows,values});
    return {rows,command:'SELECT'};
  }};
  const {PostgresStatement}=load('lib/platform/postgres-binding',{pg,'./sqlite-query':adapter});
  const DB={prepare:sql=>new PostgresStatement(pool,sql)};
  const server=load('lib/hub/server',{'cloudflare:workers':{env:{DB}},'./state-contract':contract,'./state-modules':modules});
  const {GET}=load('app/api/hub/calendar/route',{'@/lib/hub/server':server,'@/lib/hub/workspace-calendar':calendar,zod});
  for(const [owner,revision,status] of [['A',4,204],['A',2,200],['A',5,409],['B',4,200],['C',0,204]]){
    const response=await GET(new Request('https://local.invalid/api/hub/calendar',{headers:{
      'oai-authenticated-user-id':owner,'oai-authenticated-user-email':owner+'@local.invalid',
      'X-Hub-User-Id':owner,'X-Hub-Calendar-Revision':String(revision),
    }}));
    assert.equal(response.status,status);
    const {values,rows}=results.at(-1);
    assert.deepEqual(values,[revision,owner,id]);
    if(status===200)assert.deepEqual((await response.json()).values,{owner,module:id});
    else if(rows.length)assert.equal(rows[0].values_json,null);
  }
  sqlite.close();
});
