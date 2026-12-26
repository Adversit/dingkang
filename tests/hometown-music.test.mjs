import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KEEPSAKES, createWorld } from '../public/apps/xilizhuang-koutou/world.mjs';
import { journey } from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';
import { bellMeters, travelMusic } from '../public/apps/xilizhuang-koutou/fair/geo-music.mjs';

const world = createWorld(JSON.parse(readFileSync(
  new URL('../public/apps/xilizhuang-koutou/data/roads.json', import.meta.url), 'utf8'
)));
const path = journey(world);
const seconds = path.length / 94;

function fixture(t, resume) {
  const contexts = [], page = new EventTarget();
  const saved = Object.getOwnPropertyDescriptors(globalThis);
  class Audio {
    state = 'suspended';
    currentTime = 0;
    destination = {};
    sources = [];
    buffers = [];
    closes = 0;
    constructor() { contexts.push(this); }
    set(state) {
      this.state = state;
      this.onstatechange?.();
    }
    async resume() {
      if (resume) await resume();
      this.set('running');
    }
    async suspend() { this.set('suspended'); }
    async close() { ++this.closes; this.set('closed'); }
    createBuffer(channels, length, rate) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      const sound = { length, rate, getChannelData: i => data[i] };
      this.buffers.push(sound);
      return sound;
    }
    createGain() {
      return {
        gain: { cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} },
        connect() {}, disconnect() {}
      };
    }
    createBufferSource() {
      const source = {
        connect(gate) { this.gate = gate; },
        disconnect() { this.detached = true; },
        start(at, offset) { this.at = at; this.offset = offset; },
        stop(at = 0) { this.stopAt = at; },
        end() { this.onended?.(); }
      };
      this.sources.push(source);
      return source;
    }
  }
  Object.assign(globalThis, { AudioContext: Audio, document: page });
  const player = travelMusic();
  t.after(() => {
    player.dispose();
    for (const key of ['AudioContext', 'document']) {
      if (saved[key]) Object.defineProperty(globalThis, key, saved[key]);
      else delete globalThis[key];
    }
  });
  return { player, page, contexts };
}

test('the six cues still match the actual route and story pitches', () => {
  assert.deepEqual(KEEPSAKES.map(k => k.pitch), [69, 74, 76, 78, 81, 86]);
  assert.equal(bellMeters.length, KEEPSAKES.length);
  KEEPSAKES.forEach(({ node }, i) => {
    const stop = path.stops[world.route.findIndex(p => p.id === node)];
    assert.ok(Math.abs(stop.m - bellMeters[i]) < .01);
  });
});

test('a click prepares a bounded stereo clip once and waits for valid progress', async t => {
  const { player, contexts } = fixture(t);
  player.update(0, true, 'route');
  assert.equal(contexts.length, 0);
  assert.equal(await player.enable(true), true);
  const [audio] = contexts;
  const [clip] = audio.buffers;
  assert.ok(Math.abs(clip.length / clip.rate - seconds) < .0001);
  assert.ok(clip.length * 8 < 11_000_000);
  assert.ok(clip.getChannelData(1).some(x => x !== 0));
  for (const x of [null, undefined, -1, NaN, Infinity, 1, 2]) player.update(x, true, 'route');
  for (const name of ['route', 'village', 'town', 'lake']) player.update(.2, false, name);
  assert.equal(audio.sources.length, 0);
  player.update(.1, true, 'route');
  for (let frame = 1; frame <= 480; ++frame) {
    audio.currentTime = frame / 60;
    player.update(.1 + audio.currentTime / seconds, true, 'route');
  }
  assert.equal(audio.sources.length, 1);
  const [first] = audio.sources;
  assert.ok(Math.abs(first.offset - seconds * .1) < .0001);
  player.update(.3, false, 'route');
  assert.ok(first.stopAt >= 8 && first.stopAt < 8.04);
  for (let i = 0; i < 1000; ++i) player.update(i / 1000, false, 'route');
  assert.equal(audio.sources.length, 1);
  player.update(.6, true, 'route');
  first.end();
  assert.equal(audio.sources[1].detached, undefined);
  for (let i = 0; i < 50; ++i) player.update(i % 2 ? .2 : .7, true, 'route');
  assert.equal(audio.sources.filter(s => !s.detached).length, 2);
  player.update(1, false, 'town');
  player.update(0, true, 'route');
  assert.equal(audio.sources.at(-1).offset, 0);
  assert.equal(await player.enable(false), false);
  audio.sources.at(-1).end();
  assert.equal(audio.state, 'suspended');
  for (let i = 0; i < 4; ++i) {
    await player.enable(true);
    player.update(.75, true, 'route');
    await player.enable(false);
  }
  assert.equal(contexts.length, 1);
  assert.equal(audio.buffers.length, 1);
  assert.equal(audio.sources.at(-1).buffer, clip);
  player.dispose();
  player.dispose();
  assert.equal(audio.closes, 1);
  assert.ok(audio.sources.every(s => s.detached));
  assert.equal(await player.enable(true), false);
});

test('visibility, playing interruption and resume never resurrect an old offset', async t => {
  const { player, page, contexts } = fixture(t);
  await player.enable(true);
  const [audio] = contexts;
  player.update(.15, true, 'route');
  page.hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(audio.sources[0].detached, true);
  player.update(.25, true, 'route');
  page.hidden = false;
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(audio.sources.length, 1);
  player.update(.34, true, 'route');
  audio.set('interrupted');
  player.update(.41, true, 'route');
  assert.ok(audio.sources.every(s => s.detached));
  audio.set('running');
  assert.equal(audio.sources.length, 2);
  player.update(.49, true, 'route');
  assert.ok(Math.abs(audio.sources.at(-1).offset - seconds * .49) < .0001);
  player.update(.51, false, 'lake');
  assert.ok(audio.sources.at(-1).stopAt < .04);
});

test('unavailable or denied playback surfaces an error; a new gesture can retry', async t => {
  let denied = true;
  const { player, contexts } = fixture(t, () => {
    if (denied) throw new Error('NotAllowedError');
  });
  const audio = globalThis.AudioContext;
  delete globalThis.AudioContext;
  await assert.rejects(player.enable(true), /浏览器/);
  globalThis.AudioContext = audio;
  await assert.rejects(player.enable(true), /配乐未开启/);
  assert.equal(contexts[0].state, 'closed');
  assert.equal(contexts[0].buffers.length, 0);
  denied = false;
  assert.equal(await player.enable(true), true);
  assert.equal(contexts[1].sources.length, 0);
  player.update(.5, true, 'route');
  assert.equal(contexts[1].sources.length, 1);
});

test('closing while the permission request is pending cancels immediately', async t => {
  const { player, contexts } = fixture(t, () => new Promise(() => {}));
  const opening = player.enable(true);
  player.dispose();
  assert.equal(await opening, false);
  assert.equal(contexts[0].state, 'closed');
  assert.equal(contexts[0].buffers.length, 0);
});

test('a second tap during composition cancels playback and leaves a reusable context', async t => {
  const { player, contexts } = fixture(t);
  const opening = player.enable(true);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(contexts[0].buffers.length, 1);
  await player.enable(false);
  assert.equal(await opening, false);
  player.update(.16, true, 'route');
  assert.equal(contexts[0].sources.length, 0);
  assert.equal(contexts[0].state, 'suspended');
  assert.equal(await player.enable(true), true);
  player.update(0, true, 'route');
  assert.equal(contexts[0].sources.length, 1);
});

test('interrupting the first render does not report a false successful enable', async t => {
  const { player, contexts } = fixture(t);
  const opening = player.enable(true);
  await new Promise(resolve => setTimeout(resolve, 0));
  contexts[0].set('interrupted');
  await assert.rejects(opening, /配乐未开启/);
  assert.equal(contexts[0].state, 'closed');
  assert.equal(contexts[0].sources.length, 0);
  assert.equal(await player.enable(true), true);
  player.update(0, true, 'route');
  assert.equal(contexts[1].sources.length, 1);
});

test('a cancelled request stays quiet even if the browser grants it late', async t => {
  let allow;
  const { player, contexts } = fixture(t, () => new Promise(resolve => { allow = resolve; }));
  const opening = player.enable(true);
  await player.enable(false);
  assert.equal(await opening, false);
  allow();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(contexts[0].state, 'suspended');
  assert.equal(contexts[0].buffers.length, 0);
  assert.equal(contexts[0].sources.length, 0);
});

test('three keepsake shutter chimes follow the music switch and leave no sound on task switching',async t=>{
  const {player,page,contexts}=fixture(t);
  player.shutter(1);
  assert.equal(contexts.length,0);
  await player.enable(true);
  const context=contexts[0];
  const variation=[];
  for(let i=1;i<=3;i++){
    const before=context.sources.length;
    player.shutter(i);
    assert.equal(context.sources.length,before+1);
    const ring=context.sources.at(-1).buffer;
    const sample=ring.getChannelData(0);
    assert.ok(sample.length>=ring.rate*.3&&sample.length<=ring.rate*.8);
    assert.ok(sample.every(s=>Number.isFinite(s)&&Math.abs(s)<.4));
    assert.ok(sample.some(s=>Math.abs(s)>.02));
    assert.ok(Math.abs(sample.at(-1))<.0001);
    variation.push(sample.slice(2000,2140).join(','));
  }
  assert.equal(new Set(variation).size,3);
  assert.ok(context.sources.slice(0,-1).every(s=>s.detached));
  page.hidden=true;
  page.dispatchEvent(new Event('visibilitychange'));
  assert.ok(context.sources.at(-1).detached);
  player.shutter(1);assert.equal(context.sources.length,3);
  page.hidden=false;
  player.shutter(1);assert.equal(context.sources.length,4);
  await player.enable(false);
  assert.ok(context.sources.at(-1).detached);
  player.shutter(2);assert.equal(context.sources.length,4);
  await player.enable(true);
  player.shutter(1);assert.equal(context.sources.length,5);
  player.dispose();assert.ok(context.sources.at(-1).detached);
});
