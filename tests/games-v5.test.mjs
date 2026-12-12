import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createWorld, newJourney, guidePath, followPath, nearbyKeepsake, collectKeepsake,
  serialize, restore, KEEPSAKES, STOPS, recordStop,
} from '../public/apps/xilizhuang-koutou/world.mjs';
import { WORLD, walkable, walkingRoute } from '../public/apps/starfall-creature-isles/world.mjs';
import { portrait } from '../public/apps/starfall-creature-isles/world-view.mjs';
import { createScore } from '../public/apps/game-score.mjs';

const village = createWorld(JSON.parse(readFileSync(new URL(
  '../public/apps/xilizhuang-koutou/data/roads.json', import.meta.url), 'utf8')));

test('all six finds are reachable, play distinct notes and are separate from the original three pages', () => {
  const state = newJourney(village);
  assert.equal(collectKeepsake(village, state), undefined);
  assert.equal(new Set(KEEPSAKES.map(k => k.pitch)).size, 6);
  for (const item of KEEPSAKES) {
    const path = guidePath(village, state.position, item.node);
    assert.ok(path.length);
    followPath(state, path, 10000);
    assert.equal(path.length, 0);
    assert.equal(nearbyKeepsake(village, state), item);
    assert.equal(collectKeepsake(village, state), item);
    assert.equal(collectKeepsake(village, state), undefined);
  }
  assert.deepEqual(state.pages, []);
  for (const stop of STOPS) {
    followPath(state, guidePath(village, state.position, stop.node), 10000);
    assert.equal(recordStop(state, stop.id, stop.choices[0][0]).ok, true);
  }
  const resumed = restore(village, serialize(village, state)).state;
  assert.deepEqual(resumed.keepsakes, KEEPSAKES.map(k => k.id));
  assert.deepEqual(resumed.pages, state.pages);
});

test('v1 keeps prior story choices and defaults to an empty album, invalid new records are rejected', () => {
  const state = newJourney(village);
  recordStop(state, 'village', 'shade');
  const prior = JSON.parse(serialize(village, state));
  delete prior.keepsakes;
  const loaded = restore(village, JSON.stringify(prior)).state;
  assert.deepEqual(loaded.keepsakes, []);
  assert.equal(loaded.pages[0].choice, 'shade');
  for (const keepsakes of [null, 'kite', ['kite','kite'], ['fake'], Array(7).fill('wheel')])
    assert.throws(() => restore(village, JSON.stringify({ ...prior, keepsakes })), /拾珍/);
});

test('each of the six islands has a valid walking input sequence to every landmark', () => {
  assert.equal(Object.keys(WORLD).length, 6);
  const directions = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  for (const [region, { spawn, pois }] of Object.entries(WORLD)) {
    assert.equal(walkingRoute(region, spawn, { x: 0, y: 0 }), null);
    assert.deepEqual(walkingRoute(region, spawn, spawn), []);
    for (const poi of pois) {
      const steps = walkingRoute(region, spawn, poi);
      assert.ok(steps, region + '/' + poi.id);
      let { x, y } = spawn;
      for (const step of steps) {
        assert.deepEqual([step.x - x, step.y - y], directions[step.dir]);
        assert.equal(walkable(region, step.x, step.y), true);
        ({ x, y } = step);
      }
      assert.deepEqual([x, y], [poi.x, poi.y]);
    }
  }
});

test('the 24 companion portraits each have a distinct clipped viewport within their source image', () => {
  const clips = new Set();
  for (let id = 0; id < 24; id++) {
    const svg = portrait(id, 'width="52" height="52"');
    const [, box] = svg.match(/viewBox="([\d ]+)" overflow="hidden"/);
    const [x, y, width, height] = box.split(' ').map(Number);
    const [, image, w, h] = svg.match(/<image href="([^"]+)" width="(\d+)" height="(\d+)"/);
    assert.ok(width > 0 && height > 0 && x + width <= Number(w) && y + height <= Number(h));
    clips.add(image + box);
  }
  assert.equal(clips.size, 24);
});

test('music waits for consent, stops for pause or hidden tabs and does not resume after mute', async t => {
  const doc = new EventTarget(), win = new EventTarget(), events = [];
  globalThis.document = doc;
  globalThis.window = win;
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const score = createScore('village');
  await assert.rejects(score.setEnabled(true), /不支持声音/);
  assert.equal(score.enabled, false);
  win.AudioContext = class {
    constructor() { this.currentTime = 0; }
    resume() { this.state = 'running'; events.push('start'); }
    suspend() { this.state = 'suspended'; events.push('stop'); }
    createGain() {
      return { gain: { setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){} },
        connect() {} };
    }
    createOscillator() {
      return { frequency: {}, start() { events.push('note'); }, stop() {}, connect(dest) { return dest; } };
    }
  };
  t.after(() => score.setEnabled(false));
  score.chime([74]);
  assert.deepEqual(events, []);
  await score.setEnabled(true);
  assert.equal(events[0], 'start');
  assert.ok(events.includes('note'));
  score.pause(true);
  score.chime([74]);
  assert.equal(events.at(-1), 'stop');
  score.pause(false);
  await Promise.resolve();
  assert.equal(events.at(-1), 'start');
  doc.hidden = true;
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(events.at(-1), 'stop');
  await score.setEnabled(false);
  doc.hidden = false;
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(events.at(-1), 'stop');
});
