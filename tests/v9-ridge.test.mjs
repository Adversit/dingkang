import test from 'node:test';
import assert from 'node:assert/strict';
import {
  start,
  tick,
  gate,
  goal,
  stones,
  nearStone,
  current,
} from '../public/apps/xilizhuang-koutou/stops/ridge/trail.mjs';

function play(mode, route) {
  const state = start(mode, route);
  const events = [];
  function advance(frames, dir = 0, attack = false, jump = false) {
    for (let i = 0; i < frames; i++)
      tick(state, { dir, attack, jump: jump && i === 0 }, (event) => events.push(event));
  }
  return { state, hero: state.hero, events, advance };
}

test('missing the river cues loses one heart each and never awards a finish', () => {
  const { state, advance, events } = play('river');
  advance(2200);
  assert.equal(state.phase, 'lost');
  assert.equal(state.hero.hp, 0);
  assert.equal(events.filter((e) => e === 'hurt').length, 5);
  assert.equal(state.score, 0);
  assert.equal(events.includes('win'), false);
  assert.equal(start('river').buoys[0].result, null);
});

test('a wrong move breaks the lantern chain and the next lamp starts at base value', () => {
  const { state, advance } = play('river');
  for (const b of state.buoys.slice(0, 3)) {
    for (let i = 0; i < 220 && state.hero.x < b.x - 40; i++) advance(1);
    advance(1, 0, false, true);
    advance(96);
  }
  assert.deepEqual(
    state.buoys.slice(0, 3).map((b) => b.result),
    ['lit', 'miss', 'lit'],
  );
  assert.equal(state.score, 140);
  assert.equal(state.chain, 1);
  assert.equal(state.hero.hp, 4);
});

test('four distinct rapid courses cycle without changing the entry route', () => {
  const sequence = (n) =>
    start('rapid', n)
      .buoys.map((b) => Number(b.high))
      .join('');
  assert.equal(new Set([0, 1, 2, 3].map(sequence)).size, 4);
  assert.equal(sequence(4), sequence(0));
});

for (const [mode, score, route] of [
  ['river', 1500, 0],
  ['rapid', 1750, 0],
  ['rapid', 1750, 1],
  ['rapid', 1750, 2],
  ['rapid', 1750, 3],
]) {
  test(mode + ' ' + route + ' single-tap route collects ten lamps and resolves exactly once', () => {
    const { state, advance, events } = play(mode, route);
    for (const b of state.buoys) {
      for (let i = 0; i < 220 && state.hero.x < b.x - current[mode] * 0.38; i++) advance(1);
      advance(1, 0, !b.high, b.high);
    }
    advance(400);
    assert.equal(state.chain, 10);
    assert.deepEqual(
      events.filter((e) => e.endsWith('Cue')),
      state.buoys.map((b) => (b.high ? 'upCue' : 'downCue')),
    );
    assert.equal(state.phase, 'won');
    assert.equal(state.score, score);
    assert.equal(events.filter((e) => e === 'win').length, 1);
    const frozen = structuredClone(state);
    advance(500, 0, true, true);
    assert.deepEqual(state, frozen);
  });
}

test('one air jump per landing, with a short grace period after stepping off', () => {
  const { hero, events, advance } = play();
  hero.x = 319;
  advance(5, 1);
  assert.equal(hero.floor, -1);
  advance(25, 1, false, true);
  assert.equal(hero.air, true);
  advance(25, 1, false, true);
  assert.equal(hero.air, false);
  advance(35, 1, false, true);
  advance(60);
  assert.equal(events.filter((e) => e === 'jump').length, 2);
  assert.equal(hero.floor, 1);
  assert.equal(hero.air, true);
});

test('a fall costs one heart and restores footing, repeated falls end the run', () => {
  const { state, hero, advance } = play();
  for (let hp = 4; hp >= 0; hp--) {
    hero.x = 340;
    advance(50);
    assert.equal(hero.hp, hp);
    assert.equal(hero.floor, 0);
    assert.ok(hero.x < 314);
  }
  assert.equal(state.phase, 'lost');
  const frozen = structuredClone(state);
  advance(150, 1, true, true);
  assert.deepEqual(state, frozen);
  assert.equal(start().hero.hp, 5);
});

test('wrong order is reversible, one held stroke per stone and the gate blocks air travel', () => {
  const { state, hero, advance, events } = play();
  hero.x = gate - 20;
  advance(120, 1, false, true);
  assert.ok(hero.x < gate);
  hero.vx = 0;
  function ring(id) {
    hero.x = stones[id - 1];
    assert.equal(nearStone(state), id);
    advance(90, 0, true);
    advance(2);
  }
  ring(2);
  assert.deepEqual(
    events.filter((e) => e === 'ring' || e === 'wrong'),
    ['ring'],
  );
  ring(3);
  assert.equal(state.solved, 0);
  assert.ok(events.includes('wrong'));
  ring(2);
  ring(1);
  ring(3);
  assert.equal(state.solved, 3);
  assert.equal(state.score, 300);
  advance(100, 1);
  assert.ok(hero.x > gate);
});

test('the guardian locks the summit and telegraphs a charge before rushing', () => {
  const { state, hero, advance } = play();
  state.solved = 3;
  hero.x = 1638;
  advance(60, 1);
  assert.equal(state.foes[3].x, 1540);
  assert.ok(state.foes[3].charge > 0.52);
  advance(44, 1);
  assert.ok(state.foes[3].x > 1540);
  assert.ok(hero.x < goal);
  assert.equal(state.phase, 'play');
});

test('continuous input-only route through jumps, melee, chimes and summit awards once', () => {
  const { state, advance, events } = play();
  advance(186, 1, true);
  for (const frames of [36, 172, 38, 78]) advance(frames, 1, true, true);
  advance(144, 1);
  advance(45, 0, true);
  advance(66, -1);
  advance(36, 0, true);
  advance(130, 1);
  advance(42, 0, true);
  advance(123, 1, true);
  for (const frames of [42, 164, 36, 168]) advance(frames, 1, true, true);
  advance(440, 0, true);
  advance(260, 1, true);
  assert.equal(state.phase, 'won');
  assert.equal(state.foes[3].hp, 0);
  assert.equal(state.score, 1350);
  const frozen = structuredClone(state);
  advance(360, -1, true, true);
  assert.deepEqual(state, frozen);
  assert.equal(events.filter((e) => e === 'win').length, 1);
});
