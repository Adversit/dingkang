import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { setImmediate as tick } from 'node:timers/promises';
import { readArchive, executeCommand } from '../modules/novel-studio/server/store.mjs';

const source = await readFile(new URL('../public/apps/novel-studio/canvas.js', import.meta.url), 'utf8');
const seededBody = '第一段已定稿。';

async function fixture() {
  const rows = new Map();
  const adapter = {
    load: owner => rows.get(owner),
    compareAndSwap(owner, version, state_json) {
      if ((rows.get(owner)?.version ?? 0) !== version) return false;
      rows.set(owner, { version: version + 1, state_json });
      return true;
    },
  };
  async function seed(owner) {
    await executeCommand(adapter, owner, {commandId:'create',expectedVersion:0,command:{
      type:'create_project_with_scene_draft',projectId:'p',sceneId:'s',name:'作品',title:'一',body:seededBody}});
    await executeCommand(adapter, owner, {commandId:'rev',expectedVersion:1,command:{
      type:'save_revision',projectId:'p',sceneId:'s',revisionId:'r'}});
  }
  await seed('alice');
  await seed('bob');
  const calls = [];
  const storage = new Map();
  const hooks = {};
  async function open(owner = 'alice') {
    const handlers = {};
    const root = {innerHTML:'', addEventListener:(name, fn) => { handlers[name] = fn; }, querySelector:() => null};
    const window = {addEventListener() {}, NovelStudio:{shell:({content,status}) => status + content}};
    const respond = (value, status=200) => ({ok:status >= 200 && status < 300, status, json:async () => value});
    async function fetch(url, options={}) {
      const name = url.split('/').at(-1);
      const input = options.body ? JSON.parse(options.body) : null;
      if (name === 'session') return respond({authenticated:true,userId:owner});
      if (name === 'canon' && !input) return respond(await readArchive(adapter, owner));
      if (name === 'model-preference') return respond({model:'default'});
      calls.push({name,input,owner});
      if (hooks[name]) {
        const response = await hooks[name]({input, owner, respond, adapter});
        if (response) return response;
      }
      if (name === 'models') return respond({models:[]});
      if (name === 'canon') {
        try { return respond(await executeCommand(adapter, owner, input)); }
        catch (error) { return respond({error:error.message}, error.status || 400); }
      }
      const {version} = await readArchive(adapter, owner);
      if (name === 'context') return respond({previewHash:'h',stateVersion:version,revisionId:input.revisionId});
      if (name === 'draft' || name === 'review') return respond({previewHash:'h',stateVersion:version,
        revisionId:input.revisionId,text:'候选正文',issues:[],model:'actual-model'});
      throw Error('Unexpected route ' + name);
    }
    const document = {querySelector:id => id === '#root' ? root : null, body:{appendChild() {}},
      createElement:() => ({setAttribute(){},remove(){}})};
    vm.runInNewContext(source, {document,window,fetch,crypto,confirm:() => false,setTimeout:() => 0,
      sessionStorage:{getItem:k => storage.get(k) ?? null,setItem:(k,v) => storage.set(k,v),removeItem:k => storage.delete(k)}});
    await tick();
    assert.match(root.innerHTML, /nv-draft-body/);
    return {root,window,
      input:(value,id='nv-draft-body') => handlers.input({target:{id,value}}),
      click:(action, data={}) => {const btn={dataset:{nvAct:action,...data},closest:() => btn};return handlers.click({target:btn});},
    };
  }
  return {open,hooks,calls,storage,archive:(owner='alice') => readArchive(adapter,owner)};
}

for (const action of ['ai-draft','ai-review']) {
  test('V4 ' + action + ' stops on a rejected save, compares cloud content and saves the edited revision before use', async () => {
    const f = await fixture(), ui = await f.open();
    ui.input('本地新正文');
    f.hooks.canon = async ({adapter,owner}) => {
      delete f.hooks.canon;
      await executeCommand(adapter,owner,{commandId:'other-tab',expectedVersion:2,command:{
        type:'save_draft',projectId:'p',sceneId:'s',title:'一',body:'云端新正文'}});
    };
    await ui.click(action);
    assert.deepEqual(f.calls.filter(c => c.name !== 'models').map(c => c.name), ['canon']);
    assert.match(ui.root.innerHTML,/409/);
    assert.equal(await ui.window.HubBeforeLeave(),false);
    await ui.click('read-conflict');
    assert.match(ui.root.innerHTML,/云端新正文/);
    assert.match(ui.root.innerHTML,/本地新正文/);
    await ui.click('resolve-conflict');
    await ui.click(action);
    assert.deepEqual(f.calls.filter(c => c.input).map(c => c.input.command?.type || c.name),
      ['save_draft','save_draft','save_revision','context',action === 'ai-draft' ? 'draft' : 'review']);
    const revision = (await f.archive()).state.projects[0].scenes[0].revisions.at(-1);
    assert.equal(revision.body,'本地新正文');
    assert.equal(f.calls.at(-1).input.revisionId,revision.id);
  });
}

for (const failure of ['before-write','after-write','auth-expired']) {
  test('V4 replays original command after ' + failure + ', survives reload and preserves newer typing', async () => {
    const f = await fixture(), ui = await f.open();
    ui.input('第一次修改');
    f.hooks.canon = async ({input,owner,adapter,respond}) => {
      delete f.hooks.canon;
      if (failure === 'auth-expired') return respond({error:'需要登录'},401);
      if (failure === 'after-write') await executeCommand(adapter, owner, input);
      throw new TypeError('Failed to fetch');
    };
    await ui.click('ai-draft');
    assert.equal(f.calls.some(c => c.name === 'context'),false);
    ui.input('尚未发送的第二次修改');
    const bob = await f.open('bob');
    assert.doesNotMatch(bob.root.innerHTML,/第二次修改|重试原操作/);
    const restored = await f.open();
    assert.match(restored.root.innerHTML,/尚未发送的第二次修改/);
    assert.match(restored.root.innerHTML,/重试原操作/);
    await restored.click('retry-command');
    const writes = f.calls.filter(c => c.name === 'canon');
    assert.deepEqual(writes[0].input,writes[1].input);
    assert.equal((await f.archive()).version,3);
    assert.equal((await f.archive()).state.projects[0].scenes[0].draft,'第一次修改');
    assert.match(restored.root.innerHTML,/有未保存修改/);
    await restored.click('save-revision');
    assert.equal((await f.archive()).state.projects[0].scenes[0].revisions.at(-1).body,'尚未发送的第二次修改');
  });
}

test('V4 preserves original candidate across an unknown model result, refresh and explicit adoption', async () => {
  const f = await fixture(), ui = await f.open();
  await ui.click('ai-draft');
  assert.match(ui.root.innerHTML,/actual-model/);
  f.hooks.draft = () => { throw Error('连接中断'); };
  await ui.click('ai-draft');
  assert.match(ui.root.innerHTML,/是否产生费用未知/);
  const restored = await f.open();
  assert.match(restored.root.innerHTML,/候选正文/);
  assert.match(restored.root.innerHTML,/是否产生费用未知/);
  assert.equal(f.calls.filter(c => c.name === 'draft').length,2);
  await restored.click('append-candidate');
  assert.equal((await f.archive()).state.projects[0].scenes[0].draft,seededBody);
  await restored.click('save-revision');
  assert.equal((await f.archive()).state.projects[0].scenes[0].revisions.at(-1).body,seededBody + '\n\n候选正文');
});

test('V4 blocks a model run when the author types while the base revision is saving', async () => {
  const f = await fixture(), ui = await f.open();
  ui.input('修改甲');
  f.hooks.canon = async ({input}) => {
    if (input.command.type === 'save_revision') ui.input('修改乙');
  };
  await ui.click('ai-review');
  assert.equal(f.calls.some(c => c.name === 'context'),false);
  assert.equal((await f.archive()).state.projects[0].scenes[0].revisions.at(-1).body,'修改甲');
  assert.match(ui.root.innerHTML,/修改乙/);
  assert.match(ui.root.innerHTML,/有未保存修改/);
});

test('V4 distinguishes preview failure from a timed-out model and shows a failed model inventory', async () => {
  const f = await fixture();
  f.hooks.models = ({respond}) => respond({error:'目录不可用'},503);
  const ui = await f.open();
  assert.match(ui.root.innerHTML,/模型列表读取失败：目录不可用/);
  f.hooks.context = ({respond}) => respond({error:'预览被拒绝'},409);
  await ui.click('ai-draft');
  assert.doesNotMatch(ui.root.innerHTML,/是否产生费用未知/);
  assert.equal(f.calls.some(c => c.name === 'draft'),false);
  delete f.hooks.context;
  f.hooks.draft = ({respond}) => respond({error:'供应商超时'},504);
  ui.input('manual-model','nv-ai-model');
  await ui.click('ai-draft');
  assert.match(ui.root.innerHTML,/供应商超时.*是否产生费用未知/);
  assert.equal(f.calls.at(-1).input.model,'manual-model');
});
