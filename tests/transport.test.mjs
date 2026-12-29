import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import pg from 'pg';
import * as zod from 'zod';
import * as calendar from '../lib/hub/workspace-calendar.ts';
import * as intent from '../lib/hub/calendar-intent.ts';
import * as openings from '../lib/hub/calendar-openings.ts';
import * as review from '../lib/hub/calendar-review.ts';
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

function calendarRoute(DB){
  const server=load('lib/hub/server',{'cloudflare:workers':{env:{DB}},'./state-contract':contract,'./state-modules':modules});
  const schedule=load('lib/hub/calendar-day',{'./workspace-calendar':calendar,
    './calendar-intent':intent,'./calendar-openings':openings,'./calendar-review':review});
  return load('app/api/hub/calendar/route',{'@/lib/hub/server':server,
    '@/lib/hub/workspace-calendar':calendar,'@/lib/hub/calendar-day':schedule,zod});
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
  const {GET}=calendarRoute(DB);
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

test('calendar PATCH and undo bind one owner and revision across state and archive queries',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec('CREATE TABLE hub_states(owner_id TEXT,module_id TEXT,revision INTEGER,updated_at TEXT,values_json TEXT,PRIMARY KEY(owner_id,module_id));'+
    'CREATE TABLE hub_state_versions(owner_id TEXT,module_id TEXT,revision INTEGER,updated_at TEXT,values_json TEXT,PRIMARY KEY(owner_id,module_id,revision))');
  const id=calendar.WORKSPACE_CALENDAR_MODULE_ID;
  const date='2098-01-02';
  const original={'month:2098-01':JSON.stringify({plans:[{date,id:'x',title:'返稿',note:'只给自己',status:'todo'}],records:[]})};
  for(const owner of ['A','B'])db.prepare('INSERT INTO hub_states VALUES(?,?,?,?,?)').run(owner,id,6,'before',JSON.stringify(original));
  const pool={async query({text,values}){
    const statement=db.prepare(text);
    const params=Object.fromEntries(values.map((v,i)=>['$'+(i+1),v]));
    const command=text.split(' ')[0];
    if(command==='SELECT')return {rows:statement.all(params),command};
    return {rows:[],command,rowCount:statement.run(params).changes};
  }};
  const {PostgresStatement}=load('lib/platform/postgres-binding',{pg,'./sqlite-query':adapter});
  const {PATCH}=calendarRoute({
    prepare:sql=>new PostgresStatement(pool,sql),
    async batch(statements){
      const rows=[];
      for(const s of statements)rows.push(await s.execute(pool,rows.at(-1)?.meta.changes));
      return rows;
    },
  });
  const op={type:'schedule-day',date,duration:30,slots:[{id:'x',start:'09:00',end:'09:30'}]};
  function patch(expectedRevision,direction,claim=true){
    return PATCH(new Request('https://local.invalid/api/hub/calendar',{method:'PATCH',headers:{
      'content-type':'application/json',origin:'https://local.invalid',
      'oai-authenticated-user-id':'A','oai-authenticated-user-email':'A@local.invalid',
      ...(claim?{'X-Hub-User-Id':'A'}:{}),
    },body:JSON.stringify({expectedRevision,operation:{...op,direction}})}));
  }
  assert.equal((await patch(6,'assign',false)).status,401);
  const saved=await (await patch(6,'assign')).json();
  assert.equal(saved.revision,7);
  assert.equal(JSON.parse(saved.values['month:2098-01']).plans[0].title,'09:00–09:30 返稿');
  assert.equal((await patch(6,'undo')).status,409);
  const restored=await (await patch(7,'undo')).json();
  assert.equal(restored.revision,8);
  const item=JSON.parse(restored.values['month:2098-01']).plans[0];
  assert.equal(item.title,'返稿');
  assert.equal(item.note,'只给自己');
  const versions=db.prepare('SELECT owner_id,revision FROM hub_state_versions ORDER BY revision').all();
  assert.deepEqual(versions.map(v=>[v.owner_id,v.revision]),[['A',6],['A',7]]);
  const other=db.prepare("SELECT * FROM hub_states WHERE owner_id='B'").get();
  assert.equal(other.revision,6);
  assert.deepEqual(JSON.parse(other.values_json),original);
});
