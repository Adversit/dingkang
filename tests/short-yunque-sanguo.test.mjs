import test from 'node:test';
import assert from 'node:assert/strict';
import game from '../lib/short-games/yunque-sanguo.ts';

const positions = {
  风: [180, 130, 'ArrowUp'],
  林: [77, 231, 'ArrowLeft'],
  火: [283, 231, 'ArrowRight'],
  山: [180, 332, 'ArrowDown'],
};

function setup(values = [0, .25, .5, .75, 0], reducedMotion = false) {
  let calls = 0;
  const sounds = [];
  const round = game.create({
    random: () => values[calls++ % values.length],
    chime: (...notes) => sounds.push(notes),
    reducedMotion,
  });
  return { round, sounds, picks: () => calls };
}

function tap(round, name) {
  const [x, y] = positions[name];
  round.pointer('down', x, y);
  round.pointer('up', x, y);
}

// Play from visible cues alone. Sampling within the lit interval must not duplicate a beat.
function listen(round) {
  const order = [];
  for (let frame = 0; frame < 360; frame++) {
    if (round.status.includes('轮到你击鼓')) return order;
    const cue = round.status.match(/看灯 · (.) . (\d)\//u);
    if (cue && Number(cue[2]) > order.length) order.push(cue[1]);
    round.tick(1 / 60);
  }
  assert.fail('The demonstration did not yield to the player');
}

for (const mode of ['touch', 'keyboard']) {
  test(`${mode} wins four increasing orders using the displayed cues`, () => {
    const { round, picks } = setup(undefined, mode === 'keyboard');
    if (mode === 'touch') tap(round, '山');
    else round.key('Enter');
    for (const [i, score] of [20, 50, 90, 140].entries()) {
      const order = listen(round);
      assert.deepEqual(order, [...'风林火山风'].slice(0, i + 2));
      for (const name of order) {
        if (mode === 'touch') tap(round, name);
        else round.key(positions[name][2]);
      }
      assert.equal(round.score, score);
      if (i < 3) assert.equal(round.result, undefined);
    }
    assert.equal(round.result.won, true);
    assert.equal(picks(), 5);
    round.tick(12);
    tap(round, '风');
    round.key('ArrowUp');
    assert.equal(round.score, 140);
    assert.equal(picks(), 5);
  });
}

test('repeated drum has a dark gap and a second note; early presses cannot carry over', () => {
  const { round, sounds } = setup([.99], true);
  round.key(' ');
  assert.match(round.status, /山 ↓ 1\/2/);
  round.tick(.6);
  assert.doesNotMatch(round.status, /山/);
  round.tick(.2);
  assert.match(round.status, /山 ↓ 2\/2/);
  round.key('ArrowDown');
  round.pointer('down', 180, 332);
  round.tick(.8);
  round.pointer('up', 180, 332);
  assert.match(round.status, /击鼓 0\/2/);
  assert.deepEqual(sounds, [[57], [57]]);
  tap(round, '山');
  tap(round, '山');
  assert.equal(round.score, 20);
});

test('cancel, release outside, slide between drums and empty taps produce no strikes', () => {
  const { round, sounds, picks } = setup();
  round.pointer('down', -5, 120);
  round.key('Tab');
  round.tick(10);
  assert.equal(picks(), 0);
  round.key('ArrowUp');
  listen(round);
  const status = round.status;
  for (const [type, x, y] of [['cancel', 0, 0], ['up', 380, 50], ['move', 77, 231], ['up', 77, 231]]) {
    round.pointer('down', 180, 130);
    round.pointer(type, x, y);
    round.pointer('up', 180, 130);
  }
  round.pointer('down', 180, 232);
  round.pointer('up', 180, 232);
  round.key('Enter');
  assert.equal(round.status, status);
  assert.equal(sounds.length, 2);
  tap(round, '风');
  assert.match(round.status, /击鼓 1\/2/);
});

test('first error repeats the same order, second ends the game, restart discards the attempt', () => {
  const { round, sounds, picks } = setup();
  tap(round, '林');
  const order = listen(round);
  tap(round, '风');
  tap(round, '山');
  assert.match(round.status, /再听一次/);
  assert.equal(round.score, 0);
  assert.deepEqual(listen(round), order);
  assert.equal(picks(), 2);
  for (const name of order) tap(round, name);
  assert.equal(round.score, 20);
  listen(round);
  tap(round, '林');
  assert.equal(round.result.won, false);
  assert.match(round.result.text, /风/);
  const state = [round.status, sounds.length, picks()];
  round.tick(20);
  round.key('ArrowUp');
  tap(round, '风');
  assert.deepEqual([round.status, sounds.length, picks()], state);
  const fresh = setup().round;
  assert.equal(fresh.score, 0);
  assert.equal(fresh.result, undefined);
  assert.match(fresh.status, /可错 1 次/);
});

test('first frame and reduced-motion rendering preserve state and use no random picks', () => {
  const { round, sounds, picks } = setup([.5], true);
  const labels = [];
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    fillText: text => labels.push(text),
  }, { get: (target, key) => target[key] ?? (() => {}) });
  round.draw(ctx);
  assert.ok(labels.includes('轻点画面听令'));
  assert.equal(picks(), 0);
  round.key('Enter');
  for (let i = 0; i < 2; i++) round.draw(ctx);
  assert.equal(labels.filter(text => text === '看灯 · 火 →').length, 2);
  assert.equal(round.score, 0);
  assert.equal(round.result, undefined);
  assert.deepEqual(sounds, [[69]]);
  assert.equal(picks(), 2);
});
