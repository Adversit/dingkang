import assert from 'node:assert/strict';
import test from 'node:test';
import game from '../lib/short-games/mistbound-letters.ts';

const routes = [
  [[60,350],[120,350],[120,130],[300,130],[300,70]],
  [[300,70],[300,130],[60,130],[60,70]],
  [[60,70],[120,70],[120,290],[300,290],[300,350]],
];

function voyage(random = () => .5, reducedMotion = false) {
  const sounds = [];
  const round = game.create({random, reducedMotion, chime:(...notes) => sounds.push(notes)});
  function drag([from,...via]) {
    round.pointer('down', ...from);
    const to = via.pop();
    for (const point of via) round.pointer('move', ...point);
    round.pointer('up', ...to);
  }
  return {round, sounds, drag};
}

test('three deliveries clear even the extreme reef positions and varied charts', () => {
  for (let i=0; i<102; i++) {
    let seed = i;
    const random = () => i === 0 ? 0 : i === 1 ? .999999 :
      ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 2**32);
    const {round,drag,sounds} = voyage(random,i%2 === 0);
    for (const [index,route] of routes.entries()) {
      drag(route);
      assert.equal(round.score,(index+1)*130);
      assert.equal(round.result?.won,index === 2 ? true : undefined);
    }
    assert.equal(sounds.length,6);
    drag([[300,350],[180,210]]);
    round.key('ArrowUp');
    round.tick(60);
    assert.equal(sounds.length,6);
    assert.equal(round.score,390);
    assert.equal(round.result.won,true);
  }
});

test('direction keys deliver the same cargo without dragging', () => {
  const {round} = voyage(() => .5,true);
  for (const [dir,count] of [
    ['Right',3],['Up',11],['Right',9],['Up',2],
    ['Down',3],['Left',12],['Up',2],
    ['Right',3],['Down',11],['Right',9],['Down',2],
  ]) {
    for (let i=0; i<count; i++) round.key('Arrow'+dir);
  }
  assert.equal(round.result.won,true);
  assert.equal(round.score,390);
});

test('fast moves and releases cannot skip a reef or charge twice in one stroke', () => {
  const {round,drag,sounds} = voyage();
  round.pointer('down',60,350);
  round.pointer('move',300,70);
  round.pointer('move',60,350);
  round.pointer('up',300,70);
  assert.match(round.status,/船体 2\/3/);
  drag([[60,350],[300,70]]);
  assert.match(round.status,/船体 1\/3/);
  assert.equal(round.result,undefined);
  drag([[60,350],[300,70]]);
  assert.equal(round.result.won,false);
  assert.equal(round.score,0);
  drag(routes[0]);
  assert.equal(sounds.length,6);
  assert.equal(round.result.won,false);
  const fresh = voyage();
  assert.match(fresh.round.status,/船体 3\/3/);
  fresh.drag(routes[0]);
  assert.equal(fresh.round.score,130);
});

test('a wreck returns to the most recent port without losing delivered letters', () => {
  const {round,drag} = voyage();
  drag(routes[0]);
  drag([[300,70],[60,70]]);
  assert.equal(round.score,130);
  assert.match(round.status,/船体 2\/3/);
  drag(routes[1]);
  drag(routes[2]);
  assert.equal(round.score,370);
  assert.equal(round.result.won,true);
});

test('blank input, cancellation and release outside the chart cannot steer an unheld ship', () => {
  const {round,drag,sounds} = voyage();
  drag([[180,210],[300,70]]);
  round.key('Tab');
  assert.equal(sounds.length,0);
  for (const [type,x,y] of [['cancel',180,210],['move',-1,40],['up',360,70]]) {
    round.pointer('down',60,350);
    round.pointer('move',120,350);
    round.pointer(type,x,y);
    round.pointer('move',180,210);
    round.pointer('up',300,70);
    drag([[120,350],[60,350]]);
    assert.match(round.status,/船体 3\/3/);
  }
  drag(routes[0]);
  assert.equal(round.score,130);
});

test('a continuous shallow pass collects the letter when the endpoint is outside the beacon', () => {
  const {round,drag} = voyage();
  drag([[60,350],[120,350],[120,130],[300,130],[300,10]]);
  assert.equal(round.score,130);
});

test('static chart draws consume no randomness and keep their geometry under reduced motion', () => {
  let draws = 0;
  const {round,sounds} = voyage(() => { draws++; return .5; },true);
  const initial = draws, status = round.status;
  function frame() {
    const ops = [];
    const ctx = new Proxy({}, {get:(_,name) => (...args) => {
      ops.push([name,...args]);
      return {addColorStop() {}};
    }});
    round.draw(ctx);
    return ops;
  }
  const first = frame();
  assert.ok(first.length > 0);
  round.tick(1);
  assert.deepEqual(frame(),first);
  assert.equal(draws,initial);
  assert.equal(round.status,status);
  assert.equal(round.score,0);
  assert.equal(round.result,undefined);
  assert.equal(sounds.length,0);
});
