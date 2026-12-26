import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import * as catalog from '../lib/hub/catalog.ts';
import * as theme from '../lib/hub/theme.ts';
import {requestedMapPlace} from '../lib/hub/launchpad.ts';

const require = createRequire(import.meta.url);
function load(path, imports = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const {outputText} = ts.transpileModule(source, {compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    esModuleInterop:true,
  }});
  const context = {exports:{}, URLSearchParams, require:id=>imports[id] ?? require(id)};
  runInNewContext(outputText,context);
  return context.exports;
}

const games = load('../lib/hub/game-catalog.ts', {'./catalog':catalog,'./theme':theme});
const project = load('../components/motion-studio/project.ts');
const studio = load('../components/motion-studio/MotionStudio.tsx',{
  '../use-hydrated':load('../components/use-hydrated.ts'),
  './project':project,
  './paper':load('../components/motion-studio/paper.ts'),
  './gift-motion':load('../components/motion-studio/gift-motion.ts'),
  './GiftSample':load('../components/motion-studio/GiftSample.tsx',{
    './project':project,'./sample-contract':load('../components/motion-studio/sample-contract.ts'),
    '@/lib/hub/tide-media':load('../lib/hub/tide-media.ts'),'./MotionStudio.module.css':{},
  }),
  './soundtrack':load('../components/motion-studio/soundtrack.ts'),
  './media':load('../components/motion-studio/media.ts', {'./project':project}),
  '@/lib/hub/tide-media':load('../lib/hub/tide-media.ts'),
  './MotionStudio.module.css':{},
});
const Hall = load('../components/GameHall.tsx',{
  '@/lib/hub/catalog':catalog,
  '@/lib/hub/game-catalog':games,
  './use-hydrated':load('../components/use-hydrated.ts'),
  './GameHall.module.css':{},
  './motion-studio/MotionStudio':studio,
}).default;
const render = (options={})=>renderToStaticMarkup(createElement(Hall,{
  favorites:[],recentIds:[],disabled:true,allowPublicStudios:true,theme:'classic',...options,
}));

test('first paint protects the five saved games, both trips and six studio covers',()=>{
  for(const {id} of theme.hubThemes) {
    const html=render({theme:id});
    const entries=html.match(/<article[^>]*data-game=.*?<\/article>/gs);
    assert.equal(entries.length,5,id);
    for(const entry of entries){
      assert.equal((entry.match(/<button[^>]*disabled=/g)||[]).length,3);
      const guide=entry.match(/aria-describedby="([^"]+)"/)[1];
      assert.ok(entry.includes('id="'+guide+'"'));
    }
    const studios=html.match(/<nav[^>]*aria-label="创作与解谜".*?<\/nav>/s)[0];
    assert.equal(studios.match(/<button[^>]*disabled=/g).length,6);
    assert.equal(studios.match(/<img /g).length,6);
    assert.equal(html.match(/id="motion-studio"/g).length,1);
    const workshop=html.split('id="motion-studio"')[1];
    assert.match(workshop,/<fieldset\b[^>]*disabled=.*?<input[^>]*maxLength="12"/is);
    assert.match(html,/<section [^>]*id="motion-studio"[^>]*tabindex="-1"/i);
    assert.ok(html.indexOf('id="motion-studio"')>html.indexOf(studios));
    for(const [label,mode] of [['全程沙盘','sandbox'],['沿路飞览','flight']]){
      const action=html.match(/<button\b[^>]*>.*?<\/button>/gs).filter(text=>text.includes(label));
      assert.equal(action.length,1);
      assert.match(action[0],/^<button[^>]*disabled=/);
      assert.equal(requestedMapPlace(label),mode);
    }
  }
});

test('the first visible recent remains unique after old game IDs, and saved titles stay attached to their own article',()=>{
  const html=render({
    recentIds:['archived-or-missing','jlu-campus','xilizhuang-koutou'],
    favorites:['mistbound-letters','archived-or-missing'],
  });
  assert.equal(html.match(/最近玩过/g).length,1);
  const entries=html.match(/<article[^>]*data-game=.*?<\/article>/gs);
  assert.match(entries.find(entry=>entry.includes('"jlu-campus"')),/最近玩过/);
  assert.match(entries.find(entry=>entry.includes('"mistbound-letters"')),/取消收藏灯塔邮航/);
  assert.equal(html.match(/取消收藏/g).length,1);
  assert.doesNotMatch(html,/archived-or-missing/);
});

test('a shared scene selects only the public template on the first paint',()=>{
  for(const {id} of theme.hubThemes){
    const html=render({theme:id,entrySearch:'film=showcase&title=private-title&image=file-private'});
    assert.match(html,/aria-label="浮光展台预览"/);
    assert.match(html,/换成我的图/);
    assert.doesNotMatch(html,/private-title|file-private|还原星盘/);
    assert.match(render({theme:id,entrySearch:'film=showcase&film=showcase'}),/aria-label="纸上太行预览"/);
    const gift=render({theme:id,entrySearch:'film=gift&title=private-title&image=file-private'});
    assert.match(gift,/aria-label="山礼开盒预览"/);
    assert.match(gift,/下载模型 GLB/);
    assert.doesNotMatch(gift,/private-title|file-private|还原盒面/);
    assert.doesNotMatch(html,/下载模型 GLB/);
    assert.match(render({theme:id,entrySearch:'film=gift&film=showcase'}),/aria-label="纸上太行预览"/);
  }
});
