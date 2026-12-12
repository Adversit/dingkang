import {test} from 'node:test';
import assert from 'node:assert/strict';
import sky from '../lib/short-games/cloudrush-runner.ts';

function start(random = () => .5, reducedMotion = false) {
  const sounds = [];
  const round = sky.create({random, reducedMotion, chime: (...notes) => sounds.push(notes)});
  return {round, sounds};
}

// A timed sequence of real inputs; each pair totals one 1600 ms gate interval.
const presses = [1020,560,580,1200,1020,350,1080,370,1020,1160];
function fly(round, ms, release = 'up') {
  round.pointer('down', 175, 353);
  round.tick(ms / 1000);
  round.pointer(release, -10, 460);
  round.tick((1600 - ms) / 1000);
}

test('touch route: ten rings, cumulative streak bonus, one outcome and fresh restart', () => {
  for (const value of [0, .5, .999]) {
    const {round, sounds} = start(() => value);
    for (const duration of presses) fly(round, duration);
    round.tick(.001);
    assert.equal(round.result?.won, true);
    assert.equal(round.score, 1900);
    assert.match(round.status, /10 连击/);
    assert.equal(sounds.length, 11);
    const outcome = round.result;
    round.pointer('down', 10, 10);
    round.key(' ');
    round.tick(100);
    assert.equal(round.result, outcome);
    assert.equal(round.score, 1900);
    assert.equal(sounds.length, 11);
    const fresh = start().round;
    assert.equal(fresh.score, 0);
    assert.equal(fresh.result, undefined);
  }
});

test('seven rings qualify and six fall short, including when switching input modes', () => {
  for (const hits of [6, 7]) {
    const {round} = start();
    for (const ms of presses.slice(0, hits)) fly(round, ms);
    round.key(' ');
    round.tick(8);
    assert.equal(round.result?.won, hits === 7);
    assert.equal(round.score, hits * 100 + hits * (hits - 1) * 10);
  }
});

test('keyboard controls and reduced motion can finish on short frame steps', () => {
  const {round} = start(() => .2, true);
  for (const duration of presses) {
    round.key('ArrowUp');
    for (let t=0; t<duration; t+=10) round.tick(.01);
    round.key('ArrowDown');
    for (let t=duration; t<1600; t+=10) round.tick(.01);
  }
  round.tick(.01);
  assert.equal(round.result?.won, true);
  assert.equal(round.score, 1900);
});

test('cancel releases ascent, missing a ring breaks the streak and permits recovery', () => {
  const {round} = start();
  fly(round, 1020, 'cancel');
  assert.equal(round.score, 100);
  fly(round, 260);
  round.tick(.001);
  assert.match(round.status, /0 连击/);
  fly(round, 880);
  assert.equal(round.score, 200);
  assert.match(round.status, /1 连击/);
});

test('invalid start is inert and a single held input misses every crossing on a long tick', () => {
  const {round, sounds} = start();
  round.key('Tab');
  round.pointer('down', 360, 10);
  round.pointer('move', 10, 10);
  round.tick(30);
  assert.equal(round.result, undefined);
  assert.equal(sounds.length, 0);
  round.pointer('down', 10, 10);
  round.tick(17);
  assert.equal(round.result?.won, false);
  assert.equal(round.score, 0);
  assert.equal(sounds.length, 11);
});

test('drawing first, flying and finished frames never consumes random input or changes play', () => {
  let calls = 0;
  const {round, sounds} = start(() => {calls++; return .3;});
  const ctx = new Proxy({createLinearGradient: () => ({addColorStop() {}})}, {
    get(target, name) { return target[name] ?? (() => {}); },
  });
  for (const ms of [0, ...presses]) {
    if (ms) fly(round, ms);
    if (ms === presses.at(-1)) {
      round.tick(.001);
      assert.equal(round.result?.won, true);
    }
    const before = JSON.stringify({round, calls, sounds});
    round.draw(ctx);
    round.draw(ctx);
    assert.equal(JSON.stringify({round, calls, sounds}), before);
  }
});
