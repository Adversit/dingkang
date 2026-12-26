import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newReading, advance, showTime, wrapExcerpt} from '../modules/wandeng-evening/app/reading-clock.ts';

test('reading starts only by choice, for the selected duration', () => {
  for (const minutes of [5, 15, 25]) {
    const idle = newReading(minutes);
    assert.equal(idle.phase, 'ready');
    assert.equal(showTime(idle.left), String(minutes).padStart(2, '0') + ':00');
    assert.equal(advance(idle, 'refresh', 600000), idle);
    const clock = advance(idle, 'toggle', 700);
    assert.equal(clock.until, 700 + minutes * 60000);
    assert.equal(advance(clock, 'refresh', 720).phase, 'running');
    assert.equal(advance(clock, 'refresh', clock.until).phase, 'finished');
  }
});

test('pause uses the instant of the tap, not the previous rendered second', () => {
  const running = advance(newReading(5), 'toggle', 0);
  const paused = advance(running, 'toggle', 28750);
  assert.equal(paused.phase, 'paused');
  assert.equal(paused.left, 271250);
  assert.equal(showTime(paused.left), '04:32');
  assert.equal(advance(paused, 'refresh', 420000), paused);
  const next = advance(paused, 'toggle', 420000);
  assert.equal(next.until, 691250);
  assert.equal(showTime(advance(next, 'refresh', 691249).left), '00:01');
  assert.equal(advance(next, 'toggle', 691250).phase, 'finished');
});

test('a suspended tab settles at the original deadline, even across midnight', () => {
  const end = Date.parse('2026-12-27T23:59:52+08:00');
  const running = advance(newReading(15), 'toggle', end - 900000);
  const finished = advance(running, 'refresh', end + 3600000);
  assert.deepEqual(finished, {phase:'finished', minutes:15, end, left:0});
  assert.equal(advance(finished, 'refresh', end + 6000000), finished);
  assert.equal(advance(finished, 'toggle', end + 1000000), finished);
  assert.equal(showTime(finished.left), '00:00');
  assert.equal(advance(running, 'refresh', end - 1e6).left, 900000);
});

test('small bookmarks preserve line breaks, compound emoji and combining marks', () => {
  const emoji = '👨‍👨‍👦';
  const measure = text => text.replaceAll(emoji, 'O').normalize('NFC').length * 34;
  assert.deepEqual(wrapExcerpt(' \n ', 90, measure), []);
  assert.deepEqual(wrapExcerpt('微风\n\n晴', 100, measure), ['微风', '', '晴']);
  assert.deepEqual(wrapExcerpt('小' + emoji + 'e\u0301灯', 68, measure), ['小' + emoji, 'e\u0301灯']);
  assert.deepEqual(wrapExcerpt('春风吹', 102, measure), ['春风吹']);
  assert.equal(wrapExcerpt('12345', 40, measure), null);
  assert.equal(wrapExcerpt('太宽', 20, measure), null);
  assert.equal(wrapExcerpt('a\nb\nc\nd\ne', 220, measure), null);
});
