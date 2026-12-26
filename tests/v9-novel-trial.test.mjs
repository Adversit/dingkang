import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { setImmediate as nextTask } from 'node:timers/promises';
import vm from 'node:vm';
import { changedSpan, passage } from '../public/apps/novel-studio/trial.mjs';

test('selected text keeps the exact UTF-16 offsets of the second occurrence, including emoji', () => {
  const text = '灯船🛶。\n灯船🛶。\n第三段';
  const start = text.lastIndexOf('船');
  const part = passage(text, start, start + 3);
  assert.deepEqual(part, { start, end: start + 3, selected: true, original: '船🛶' });
  const next = text.slice(0, part.start) + '影' + text.slice(part.end);
  assert.equal(next, '灯船🛶。\n灯影。\n第三段');
});

test('a selection can cross paragraph breaks without losing whitespace or literal markup', () => {
  const text = '甲\n  <i>月</i>\n\n乙  \n丙';
  const part = passage(text, 2, text.length - 2);
  assert.equal(part.original, '  <i>月</i>\n\n乙  ');
  assert.equal(part.selected, true);
});

test('a single caret chooses the whole paragraph and leaves indentation and separators intact', () => {
  const text = '  早渡。\r\n\r\n  晚渡。';
  for (const offset of [0, 3, 5]) {
    assert.deepEqual(passage(text, offset, offset), {start: 0, end: 5, selected: false, original: '  早渡。'});
  }
  const last = passage(text, text.length, text.length);
  assert.equal(last.start, text.lastIndexOf('  '));
  assert.equal(last.original, '  晚渡。');
  assert.equal(last.end, text.length);
});

test('a blank line picks the nearest paragraph, preferring the earlier one on a tie', () => {
  assert.equal(passage('甲\n\n乙', 2, 2).original, '甲');
  assert.equal(passage('甲\n\n\n\n乙', 4, 4).original, '乙');
  assert.equal(passage('\n\n乙', 0, 0).original, '乙');
  assert.equal(passage('甲\n\n', 3, 3).original, '甲');
});

test('blank selections cannot expand into a different paragraph and overwrite it', () => {
  assert.equal(passage('正文\n   \n正文', 3, 6), null);
  assert.equal(passage('', 0, 0), null);
  assert.equal(passage('  \t\n　', 2, 2), null);
});

test('one multiline paste updates manuscript statistics once and still accepts a same-length edit', async () => {
  const source = await readFile(new URL('../public/apps/novel-studio/canvas.js', import.meta.url), 'utf8');
  const counts = [];
  const events = {};
  const root = {
    addEventListener(type, handler) { events[type] = handler; },
    querySelector(selector) {
      if (selector === '.nv-count') return { set textContent(text) { counts.push(text); } };
      return null;
    },
  };
  vm.runInNewContext(source, {
    document: {querySelector: selector => selector === '#root' ? root : null},
    window: {addEventListener() {}},
    fetch: async () => Response.json({authenticated: false, userId: null}),
  });
  await nextTask();
  assert.match(root.innerHTML, /nv-draft-body/);
  const input = value => events.input({target: {id:'nv-draft-body', value}});
  const paste = Array(180).fill('灯船').join('\n');
  for (let i = 0; i < 359; i++) input(paste);
  assert.deepEqual(counts, ['360 字 · 180 段']);
  input(paste.replace('\n', '上'));
  assert.deepEqual(counts, ['360 字 · 180 段', '361 字 · 179 段']);
});

test('the comparison preserves Unicode characters and never overlaps prefix and suffix', () => {
  for (const [original, next, expected] of [
    ['星🌘落', '星🌕落', ['星', '🌘', '落']],
    ['一叶舟', '一叶扁舟', ['一叶', '', '舟']],
    ['一叶扁舟', '一叶舟', ['一叶', '扁', '舟']],
    ['雨雨雨', '雨雨', ['雨雨', '雨', '']],
    ['🛶渡河', '', ['', '🛶渡河', '']],
    ['甲乙', '甲乙', ['甲乙', '', '']],
    ['江\n月', '江\n风', ['江\n', '月', '']],
  ]) {
    const result = changedSpan(original, next);
    assert.deepEqual(result, expected);
    assert.equal(result.join(''), original);
  }
});
