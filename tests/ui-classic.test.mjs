import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import * as catalog from '../lib/hub/catalog.ts';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const {Children, isValidElement} = require('react');
const source = readFileSync(new URL('../components/hub-scenes/ClassicStage.tsx', import.meta.url), 'utf8');
const {outputText} = ts.transpileModule(source, {compilerOptions: {
  jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
}});
const stage = {};
runInNewContext(outputText, {
  exports: stage,
  require: id => id === '@/lib/hub/catalog' ? catalog : id.endsWith('.css') ? {} : require(id),
});

function render(overrides = {}) {
  const calls = [];
  const tree = stage.default({
    section: 'all', title: '技术作品集', search: '', searchBox: 'search', disabled: false, recentModules: [],
    onSection: id => calls.push(id), onLaunch: item => calls.push(item), ...overrides,
  });
  const buttons = [];
  function walk(node) {
    if (!isValidElement(node)) return;
    if (node.type === 'button') buttons.push(node.props);
    Children.forEach(node.props.children, walk);
  }
  walk(tree);
  for (const button of buttons) if (!button.disabled) button.onClick();
  return {buttons, calls};
}

const journal = catalog.moduleById('wandeng-evening');
const recentModules = [catalog.moduleById('starfall-creature-isles'), journal, catalog.moduleById('zhizheng-research')];

test('a new workspace opens the calendar, journal and both demos directly', () => {
  assert.deepEqual(render({search: '  '}).calls, ['personal', journal, 'lantern', 'tide']);
});

test('recents keep their order and a recent journal is offered once', () => {
  assert.deepEqual(render({recentModules}).calls, [...recentModules, 'personal', 'lantern', 'tide']);
  assert.deepEqual(render({recentModules, section: 'portfolio'}).calls, recentModules);
});

test('search and dedicated spaces leave navigation to the shared results and controls', () => {
  for (const section of ['all', 'portfolio', 'personal', 'play', 'favorites']) {
    assert.equal(render({section, recentModules, search: '论文'}).buttons.length, 0);
  }
  for (const section of ['personal', 'play', 'favorites']) {
    assert.equal(render({section, recentModules}).buttons.length, 0);
  }
});

test('a busy workspace disables every shortcut and recent launch', () => {
  const {buttons, calls} = render({recentModules, disabled: true});
  assert.ok(buttons.length > 0 && buttons.every(button => button.disabled));
  assert.deepEqual(calls, []);
});
