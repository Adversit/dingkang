import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import * as catalog from '../lib/hub/catalog.ts';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../components/hub-scenes/ClassicStage.tsx', import.meta.url), 'utf8');
const {outputText} = ts.transpileModule(source, {compilerOptions: {
  jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
}});
const context = {
  exports: {},
  require: id => id === '@/lib/hub/catalog' ? catalog : id.endsWith('.css') ? {} : require(id),
};
runInNewContext(outputText, context);
const view = (props = {}) => renderToStaticMarkup(createElement(context.exports.default, {
  section:'all', title:'技术作品集', search:'', recentModules:[], searchBox:createElement('input',{type:'search'}),
  ...props,
}));

test('home has one local clock, one search and direct access to the personal library', () => {
  const html = view();
  assert.equal(html.match(/type="search"/g).length, 1);
  assert.match(html, /专注 25 分钟/);
  assert.match(html, /我的收藏/);
  assert.match(html, /文件与存档/);
  assert.match(html, /技术工具/);
  assert.doesNotMatch(html, /最近使用/);
  assert.equal(view({recentModules:[catalog.moduleById('wandeng-evening')]}).match(/晚灯/g).length,1);
});

test('queries and dedicated pages retain exactly one search without home tools', () => {
  for (const props of [{search:'查论文'}, {section:'favorites',title:'我的收藏'}, {section:'play',title:'游戏与 Demo'}]) {
    const html=view(props);
    assert.equal(html.match(/type="search"/g).length,1);
    assert.doesNotMatch(html,/专注 25 分钟|快捷打开|技术工具/);
  }
  assert.match(view({search:'  '}), /专注 25 分钟/);
  assert.doesNotMatch(view({section:'play',title:'游戏与 Demo'}), /选择<\/kbd>/);
});

test('the focus clock keeps fractional seconds across pauses and catches up after navigating away', () => {
  const {readFocus,toggleFocus}=context;
  const cycle=toggleFocus(undefined, 1000);
  assert.equal(readFocus(cycle, 1000).remaining, 1500000);
  const held=toggleFocus(cycle, 2501);
  assert.equal(readFocus(held, 8000000).remaining, 1498499);
  const resumed=toggleFocus(held, 8000000);
  assert.equal(readFocus(resumed, 9498498).remaining, 1);
  assert.equal(readFocus(resumed, 9498499).mode, 'done');
  assert.equal(readFocus(resumed, 9999999).remaining, 0);
  assert.equal(readFocus(toggleFocus(resumed, 9999999), 9999999).remaining, 1500000);
  assert.equal(readFocus(undefined, 1000).mode, 'idle');
});
