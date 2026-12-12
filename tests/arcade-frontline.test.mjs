import test from 'node:test';
import assert from 'node:assert/strict';
import {Frontline} from '../public/apps/pocket-arcade-ten/defense.mjs';
import {tasks} from '../public/apps/pocket-arcade-ten/relay.mjs';

function tap(game, x) {
  game.onPointer('down', x, 380);
  game.onPointer('up', x, 380);
}

function drop(game) {
  const before = game.round;
  for (let i = 0; i < 70 && !game.done && game.round === before; i++) game.update(.04);
  assert.equal(game.round, before + 1);
}

test('first touch starts the clock, release and cancellation leave the last choice in place', () => {
  const game = new Frontline({});
  game.update(.04);
  game.onPointer('move', 50, 200);
  assert.equal(game.time, 0);
  game.onPointer('down', 50, 200);
  game.onPointer('move', 910, 200);
  game.onPointer('cancel', 490, 200);
  game.onPointer('move', 490, 200);
  assert.equal(game.p.x, 760);
  game.update(.04);
  assert.ok(game.time > 0);
  tap(game, 480);
  game.onPointer('move', 920, 200);
  assert.equal(game.p.x, 480);
});

test('following the matching endpoint repairs damage and survives all crossing patterns', () => {
  const results = [];
  const game = new Frontline({finish:r=>results.push(r)});
  tap(game, 760);
  drop(game);
  assert.equal(game.lives, 2);
  for (let i=1;i<18;i++) {
    const lamp = game.lamps.find(l => l.kind === game.target);
    tap(game, 200 + 280*lamp.to);
    drop(game);
    if (i===3) assert.equal(game.lives, 3);
  }
  assert.equal(results.length, 1);
  assert.equal(results[0].win, true);
  assert.ok(results[0].score > 0);
});

test('staying put loses, freezes the score and permits a clean retry', () => {
  const results = [];
  const game = new Frontline({finish:r=>results.push(r)});
  tap(game, 200);
  for(let i=0;i<500;i++) game.update(.04);
  assert.equal(results.length, 1);
  assert.equal(results[0].win, false);
  const {score, time} = game;
  tap(game, 760);
  game.update(.04);
  assert.deepEqual([game.score,game.time,game.p.x],[score,time,200]);
  const retry = new Frontline({});
  assert.deepEqual([retry.round,retry.lives,retry.score],[0,3,0]);
});

test('relay keeps continuous movement and only counts its own falling lanterns',()=>{
  const game = new tasks.frontline.play({relay:true});
  tap(game, 312);
  assert.equal(game.p.x, 312);
  assert.equal(game.lamps.length, 0);
  for (let i=0; i<750 && !tasks.frontline.done(game); i++) {
    if (game.lights.length) tap(game, game.lights[0].x);
    game.update(.04);
  }
  assert.equal(tasks.frontline.done(game), true);
  assert.equal(game.score, 0);
});
