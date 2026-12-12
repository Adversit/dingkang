import assert from 'node:assert/strict';
import test from 'node:test';
import { Patrol } from '../public/apps/pocket-arcade-ten/rogue/patrol.mjs';

test('all three patrols reach camp, including a last-step win', () => {
  const paths = [[21,22,17,12,7,2,3,4], [21,20,15,10,11,12,17,12,7,2,3,4], [21,16,17,12,7,8,13,8,3,4]];
  for (const [level,path] of paths.entries()) {
    const g = new Patrol(level);
    for (const n of path) {
      assert.equal(g.danger(n),false);
      assert.ok(g.move(n));
    }
    assert.equal(g.result,'win');
    assert.equal(g.steps,12-path.length);
    assert.equal(g.stars.size,0);
    assert.equal(g.move(3),undefined);
    assert.equal(g.position,4);
  }
});

test('a red tile predicts collision, a fresh run restores every resource', () => {
  const g = new Patrol();
  assert.equal(g.danger(15),true);
  assert.equal(g.move(15),'caught');
  assert.equal(g.move(20),undefined);
  const retry = new Patrol(g.level);
  assert.equal(retry.steps,12);
  assert.equal(retry.move(21),'collect');
  assert.equal(retry.danger(16),true);
  assert.equal(retry.move(16),'caught');
});

test('invalid moves, row wrapping and rocks cost nothing, repeated harvest cannot win', () => {
  const g = new Patrol();
  for (const n of [19,20,22,14,16,-1,25,21.5,null]) assert.equal(g.move(n),undefined);
  assert.equal(g.steps,12);
  g.move(21);
  g.move(22);
  assert.equal(g.move(23),undefined);
  assert.equal(g.steps,10);
  for(let i=0;i<5;i++) { g.move(21); g.move(22); }
  assert.equal(g.stars.size,2);
  assert.equal(g.result,'tired');
});

test('entering camp with missing stars keeps a live run', () => {
  const g = new Patrol();
  for (const n of [21,20,15,10,11,6,1,2,3,4]) g.move(n);
  assert.equal(g.position,4);
  assert.equal(g.result,'');
  assert.equal(g.stars.size,1);
});
