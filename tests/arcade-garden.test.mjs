import test from 'node:test';
import assert from 'node:assert/strict';
import { Garden } from '../public/apps/pocket-arcade-ten/games/garden.mjs';
import { tasks } from '../public/apps/pocket-arcade-ten/relay.mjs';

function tap(game, x, y) {
  game.onPointer('down', x, y);
  game.onPointer('up', x, y);
}

test('only successful planting starts the clock and removing the last plant does not stop it', () => {
  const garden = new Garden({});
  garden.action('0');
  tap(garden, 40, 229);
  tap(garden, 860, 229);
  garden.update(9);
  assert.deepEqual([garden.time, garden.sun, garden.wave, garden.beeRow], [0, 225, 0, -1]);
  tap(garden, 147, 325);
  assert.equal(garden.beeRow, 2);
  assert.equal(garden.sun, 175);
  garden.action('shovel');
  tap(garden, 147, 325);
  garden.update(.25);
  assert.equal(garden.time, .25);
  assert.equal(garden.plants.length, 0);
});

test('one bee changes rows without cost and accelerates only the selected row', () => {
  const sounds = [];
  const garden = new Garden({sound: name => sounds.push(name)});
  garden.action('suggest');
  const flower = garden.plants[0];
  garden.action('1');
  tap(garden, 243, 229);
  const shooter = garden.plants[1];
  shooter.timer = 2;
  garden.update(.25);
  assert.equal(flower.timer, 4.625);
  assert.equal(shooter.timer, 1.75);
  tap(garden, 47, 229);
  tap(garden, 47, 229);
  tap(garden, 47, 565);
  assert.equal(garden.beeRow, 1);
  assert.equal(garden.sun, 75);
  assert.equal(sounds.filter(s => s === 'upgrade').length, 1);
  garden.update(.25);
  assert.equal(flower.timer, 4.375);
  assert.equal(shooter.timer, 1.375);
});

test('bee heals a shield up to its cap and leaves pepper fuse unchanged', () => {
  const garden = new Garden({});
  garden.plant(3, 2, 2);
  garden.plant(3, 4, 4);
  const [shield, pepper] = garden.plants;
  shield.hp -= 2;
  garden.update(.125);
  assert.equal(shield.hp, 599.5);
  garden.update(.125);
  assert.equal(shield.hp, shield.max);
  assert.equal(pepper.timer, .25);
});

test('a second breach names the lane and settles once, retry and relay are independent', () => {
  const results = [];
  const garden = new Garden({finish: result => results.push(result)});
  garden.action('suggest');
  const breach = () => {
    garden.enemies.push({x:55, y:517, hp:10, kind:0, speed:10, row:4, slow:0, flash:0});
    garden.update(.02);
  };
  breach();
  assert.equal(garden.gates[4], 0);
  breach();
  const end = garden.time;
  tap(garden, 48, 325);
  garden.update(.02);
  assert.equal(garden.time, end);
  assert.equal(results.length, 1);
  assert.equal(results[0].win, false);
  assert.match(results[0].text, /第 5 行/);
  const retry = new Garden({});
  assert.deepEqual([retry.beeRow, retry.time, retry.gates[4]], [-1, 0, 1]);
  const relay = new tasks.garden.play({relay:true});
  tap(relay, 48, 325);
  relay.update(.02);
  assert.equal(relay.time, .02);
  assert.equal(relay.sun, 400);
  assert.equal(relay.beeRow, -1);
});
