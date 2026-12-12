import test from 'node:test';
import assert from 'node:assert/strict';
import game from '../lib/short-games/xilizhuang-koutou.ts';

function play(random = () => 0, reducedMotion = false) {
  const sounds = [];
  const round = game.create({ random, reducedMotion, chime: (...notes) => sounds.push(notes) });
  function land() {
    const count = sounds.length;
    for (let i = 0; i < 110 && sounds.length === count; i++) round.tick(1 / 60);
    assert.equal(sounds.length, count + 1);
  }
  return {round, sounds, land};
}

test('dragging the basket wins a full harvest and freezes scoring until restart', () => {
  const {round, sounds, land} = play();
  round.pointer('down', 116, 200);
  for (const x of [116, 180, 244, 308, 52, 116, 180, 244]) {
    round.pointer('move', x, 330);
    land();
  }
  assert.equal(round.result.won, true);
  assert.equal(round.score, 136);
  round.pointer('down', 48, 120);
  round.key('ArrowRight');
  round.tick(50);
  assert.equal(sounds.length, 8);
  assert.equal(round.score, 136);
  const fresh = play().round;
  assert.equal(fresh.score, 0);
  assert.equal(fresh.result, undefined);
  assert.match(fresh.status, /0\/8/);
});

test('keyboard wins on final drop with reduced motion, including misses and wraparound', () => {
  const {round, land} = play(() => 0, true);
  // Miss the first four fruit, avoiding the third drop’s burr on the left.
  round.key('ArrowRight');
  round.key('ArrowRight');
  land(); land(); land();
  round.key('ArrowLeft');
  land();
  for (const count of [-3, 1, 1, 1, 1, -4, 1, 1]) {
    for (let i = 0; i < Math.abs(count); i++) round.key(count < 0 ? 'ArrowLeft' : 'ArrowRight');
    land();
  }
  assert.equal(round.result.won, true);
  assert.match(round.status, /8\/8 .* 0 /);
});

test('cancel, release and out-of-bounds clear the drag, a burr costs one fruit', () => {
  const {round, land} = play();
  round.pointer('down', 116, 330);
  round.pointer('cancel', 0, 0);
  round.pointer('move', 240, 220);
  land();
  round.pointer('down', 180, 225);
  round.pointer('up', 180, 225);
  round.pointer('move', 0, 0);
  land();
  assert.match(round.status, /2\/8/);
  round.pointer('down', 0, 200);
  round.pointer('move', 361, 50);
  round.pointer('move', 244, 330);
  land();
  assert.match(round.status, /1\/8/);
  round.tick(30);
  assert.equal(round.result.won, false);
});

test('stationary basket cannot win, large frames resolve the same as small ones', () => {
  const a = play(), b = play();
  a.round.tick(30);
  for (let i = 0; i < 1800; i++) b.round.tick(1 / 60);
  assert.equal(a.round.result.won, false);
  assert.deepEqual(a.round.result, b.round.result);
  assert.deepEqual(a.sounds, b.sounds);
  assert.equal(a.sounds.length, 12);
});

test('edge taps work on a different route and redraws never advance the harvest', () => {
  let rolls = 0;
  const {round, sounds, land} = play(() => { rolls++; return .999; });
  const ctx = new Proxy({createLinearGradient: () => ({addColorStop() {}})}, {
    get(target, name) { return target[name] ?? (() => {}); },
  });
  for (const x of [116, 0, 359, 244, 180, 116, 0, 359]) {
    const before = JSON.stringify({round, rolls, sounds});
    round.draw(ctx);
    round.draw(ctx);
    assert.equal(JSON.stringify({round, rolls, sounds}), before);
    round.pointer('down', x, 380);
    round.pointer('up', x, 380);
    land();
  }
  assert.equal(round.result.won, true);
  assert.equal(round.score, 136);
});
