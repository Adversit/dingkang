import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  encounters, pourDuration, pourTea, polish, woodSections, weigh, weights, oneJin,
  turnPage, landscapePages, upsideDown,
} from '../public/apps/xilizhuang-koutou/fair/encounters.mjs';

test('each fictional neighbour has one distinct save bit and local source notes', () => {
  assert.deepEqual(Object.keys(encounters), ['village', 'orchard', 'market', 'lake']);
  const all = Object.values(encounters);
  assert.deepEqual(all.map(item => item.bit), [1, 2, 4, 8]);
  assert.equal(new Set(all.map(item => item.name)).size, 4);
  for (const item of all) {
    for (const field of ['title', 'greeting', 'action', 'farewell', 'locale', 'fact']) assert.ok(item[field]);
    assert.ok(item.sources.length >= 2);
    for (const {label, url} of item.sources) {
      assert.ok(label);
      assert.equal(new URL(url).protocol, 'https:');
    }
  }
  assert.match(encounters.village.fact, /口头镇/);
  assert.match(encounters.orchard.fact, /行唐枣木制品制作技艺/);
  assert.match(encounters.market.fact, /口头镇秦台村/);
  assert.match(encounters.lake.fact, /九口子乡周家庄村南/);
  assert.match(encounters.lake.greeting, /上回/);
});

test('tea can be poured in either order, measured from the press and clamped at each rim', () => {
  const start = [0, 0];
  for (const first of [0, 1]) {
    const sip = pourTea(start, first, pourDuration / 4);
    assert.equal(sip.cups[first], 0.25);
    assert.equal(sip.done, false);
    const tap = pourTea(start, first, 0, true);
    assert.equal(tap.cups[first], 0.5);
    const full = pourTea(tap.cups, first, 1, true);
    assert.equal(full.cups[first], 1);
    assert.deepEqual(pourTea(start, first, pourDuration * 10), full);
    assert.equal(full.done, false);
    assert.deepEqual(pourTea(full.cups, 1 - first, pourDuration), { cups: [1, 1], done: true });
  }
  assert.deepEqual(start, [0, 0]);
});

test('a fast stroke fills all crossed grain, including the return direction, without counting twice', () => {
  const end = woodSections - 1;
  assert.equal(polish(0, 0, end).done, true);
  assert.equal(polish(0, end, 0).done, true);
  const middle = polish(0, 1, end - 1);
  assert.equal(middle.done, false);
  assert.deepEqual(polish(middle.mask, end - 1, 1), middle);
  const edges = polish(polish(0, 0).mask, end);
  assert.equal(edges.done, false);
  assert.equal(polish(edges.mask, 1, end - 1).done, true);
});

test('the scale weighs the actual selection, removes any potato and has two balanced pairs', () => {
  assert.equal(oneJin, 500);
  const balanced = [];
  for (let i = 0; i < weights.length; i++) {
    const first = weigh(0, i);
    assert.deepEqual(weigh(first.mask, i), { mask: 0, grams: 0, done: false });
    for (let j = i + 1; j < weights.length; j++) {
      const next = weigh(first.mask, j);
      assert.equal(next.grams, weights[i] + weights[j]);
      assert.deepEqual(weigh(next.mask, i), weigh(0, j));
      if (next.done) balanced.push(next.grams);
    }
  }
  assert.deepEqual(balanced, [500, 500]);
  assert.ok(weigh(0b0111, 3).grams > oneJin);
});

test('the four picture parts can be corrected in either order or after extra flips', () => {
  assert.equal(landscapePages, 4);
  const flipped = [0, 1, 2, 3].filter(i => upsideDown & (1 << i));
  assert.equal(flipped.length, 2);
  for (const i of [0, 1, 2, 3]) {
    const wrong = turnPage(upsideDown, i);
    assert.equal(wrong.done, false);
    assert.deepEqual(turnPage(wrong.mask, i), { mask: upsideDown, done: false });
  }
  const [a, b] = flipped;
  assert.deepEqual(turnPage(turnPage(upsideDown, a).mask, b), { mask: 0, done: true });
  assert.deepEqual(turnPage(turnPage(upsideDown, b).mask, a), { mask: 0, done: true });
});
