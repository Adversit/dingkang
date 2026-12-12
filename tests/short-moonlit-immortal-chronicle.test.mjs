import assert from 'node:assert/strict';
import test from 'node:test';
import game from '../lib/short-games/moonlit-immortal-chronicle.ts';

function setup(seed = 0.5, reducedMotion = false) {
  const chimes = [];
  const round = game.create({random: () => seed, reducedMotion, chime: (...notes) => chimes.push(notes)});
  const press = () => round.pointer('down', 180, 367);
  const release = () => round.pointer('up', 180, 367);
  return {round, press, release, chimes};
}

test('unaimed moves, stray keys and out-of-bounds starts leave the clock idle', () => {
  const {round, chimes} = setup();
  const start = round.status;
  round.key('Tab');
  round.key('');
  round.pointer('down', -1, 230);
  round.pointer('down', 230, 420);
  round.pointer('move', 20, 40);
  round.tick(30);
  assert.equal(round.status, start);
  assert.equal(round.result, undefined);
  assert.deepEqual(chimes, []);
});

test('touch and keyboard win every recipe, including reduced motion and different frame rates', () => {
  for (const seed of [0, 0.5, 0.999]) {
    for (const keyboard of [false, true]) {
      for (const fps of [20, 60]) {
        const {round, press, release, chimes} = setup(seed, keyboard);
        function control(heat, seconds) {
          if (keyboard) round.key(heat ? 'ArrowUp' : 'ArrowDown');
          else if (heat) press();
          else release();
          for (let i = 0; i < Math.round(seconds * fps); i++) round.tick(1 / fps);
        }
        control(true, 1.75);
        for (let i = 0; i < 6; i++) {
          control(false, 0.6);
          control(true, 0.4);
        }
        assert.equal(round.result?.won, true);
        assert.equal(round.score, 60);
        assert.ok(chimes.length > 1);
      }
    }
  }
});

test('a long frame only earns the part actually inside the range, then overheating times out once', () => {
  const {round, press, release, chimes} = setup();
  press();
  round.tick(20);
  assert.equal(round.score, 12); // 30 degrees at 24 degrees per second
  assert.equal(round.result?.won, false);
  const before = [round.status, round.result, chimes.length];
  release();
  press();
  round.key('ArrowDown');
  round.tick(10);
  assert.deepEqual([round.status, round.result, chimes.length], before);
  const fresh = setup().round;
  assert.equal(fresh.score, 0);
  assert.equal(fresh.result, undefined);
});

test('cancel, move outside and release outside all stop heating without restarting on re-entry', () => {
  for (const event of ['cancel', 'move', 'up']) {
    const {round, press} = setup();
    press();
    round.tick(0.5);
    round.pointer(event, event === 'cancel' ? 180 : 360, 128);
    round.pointer('move', 180, 128);
    round.tick(20);
    assert.equal(round.score, 0);
    assert.equal(round.result?.won, false);
  }
});

test('reaching six seconds exactly as the clock runs out wins, a tenth later loses', () => {
  for (const delay of [0, 0.1]) {
    const {round, press, release} = setup();
    press();
    release();
    round.tick(15 - 6 - 43 / 24 + delay);
    press();
    round.tick(43 / 24);
    for (let i = 0; i < 6; i++) {
      press();
      round.tick(0.4);
      release();
      round.tick(0.6);
    }
    assert.equal(round.result?.won, delay === 0);
    assert.equal(round.score, delay ? 59 : 60);
  }
});

test('drawing neither advances the round nor samples a new recipe', () => {
  let calls = 0;
  const round = game.create({random: () => { calls++; return 0; }, reducedMotion: true, chime: () => {}});
  const ctx = new Proxy({}, {get: (obj, prop) => obj[prop] ?? (() => ({addColorStop() {}}))});
  const before = [round.status, round.score, calls];
  round.draw(ctx);
  round.draw(ctx);
  assert.deepEqual([round.status, round.score, calls], before);
  assert.equal(round.result, undefined);
});
