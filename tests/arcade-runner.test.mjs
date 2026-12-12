import assert from 'node:assert/strict';
import test from 'node:test';
import { Runner } from '../public/apps/pocket-arcade-ten/games/runner.mjs';

function tap(g, lane) {
  const x = lane ? 700 : 230;
  g.onPointer('down', x, 440);
  g.onPointer('up', x, 440);
}
function run(g, strategy, limit = 2500) {
  for (let i = 0; i < limit && !g.done; i++) {
    const e = g.events[0];
    if (e) {
      const lane = strategy(g, e);
      if (!g.started || lane !== g.lane) tap(g, lane);
    }
    g.update(.02);
  }
}
const plus = (_, e) => e.kind === 'gate' ? e.ops.findIndex(o => o.op === '+') : 1 - e.lane;

test('runner tap sticks after release, upward swipe jumps once, cancel and short movement do not jump', () => {
  const g = new Runner({});
  for (let frame=0; frame<250; frame++) g.update(.04);
  assert.equal(g.gateNo, 0);
  assert.equal(g.time, 0);
  tap(g, 1);
  g.update(.1);
  assert.equal(g.lane, 1);
  g.onPointer('down', 240, 400);
  g.onPointer('up', 240, 370);
  assert.equal(g.jump, 0);
  g.onPointer('down', 240, 400);
  g.onPointer('cancel', 240, 100);
  assert.equal(g.jump, 0);
  g.onPointer('down', 240, 400);
  g.onPointer('move', 240, 300);
  assert.ok(g.jump > 0);
  g.update(.1);
  const remaining = g.jump;
  g.action('jump');
  assert.equal(g.jump, remaining);
  g.hurdle(0);
  assert.equal(g.army, 12);
});

test('runner three optimal choices absorb exactly one collision', () => {
  const g = new Runner({});
  const opts = [{op: '+', val: 12}, {op: '×', val: 1.5}];
  g.through(opts);
  g.through(opts);
  tap(g, 1);
  g.through(opts);
  assert.equal(g.army, 54);
  assert.ok(g.shield);
  g.hurdle(1);
  assert.equal(g.army, 54);
  assert.equal(g.shield, false);
  g.hurdle(1);
  assert.equal(g.army, 43);
});

test('runner relay passes 30 with existing plus strategy and classic game settles once', () => {
  const relay = new Runner({relay: true});
  run(relay, plus, 450);
  assert.ok(relay.army >= 30);
  assert.equal(relay.frozen, false);
  const results = [];
  const ui = {finish: result => results.push(result)};
  const g = new Runner(ui);
  run(g, plus);
  assert.equal(g.gateNo, 10);
  assert.equal(results[0].win, true);
  const score = g.score;
  g.update(1);
  assert.equal(g.score, score);
  assert.equal(results.length, 1);
  const retry = new Runner(ui);
  assert.equal(retry.score, 0);
  assert.equal(retry.army, 12);
  run(retry, (game, e) => 1 - plus(game, e));
  assert.equal(results[1].win, false);
  assert.equal(results.length, 2);
});
