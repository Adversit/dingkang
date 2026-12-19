import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {
  cueLabels, encodeLens, films, indigoWhite, initialInstrument, perform, presets, printLens,
  readLens, shareLink, stepDelay,
} from '../lib/astra/instrument.ts';
import {checkPicture, openExhibit, photoScore, releasePhoto} from '../lib/astra/exhibit.ts';

const base = () => initialInstrument(null);
const tick = state => perform(state, {type: 'tick'});
const cue = (state, target) => perform(state, {type: 'cue', target});
const arrange = (state, mood) => perform(state, {type: 'arrange', mood});

test('Astra shares a bounded optical recipe and restores leading zero notes and range limits', () => {
  for (const lens of [...presets, {...presets[0], x: 0, y: 100, tempo: 60}, {...presets[0], x: 100, y: 0, tempo: 144}]) {
    const url = new URL(shareLink('https://example.com/demo?other=value#secret', lens));
    assert.equal(url.pathname, '/');
    assert.equal(url.hash, '');
    assert.deepEqual([...url.searchParams.keys()], ['space', 'demo', 'lens']);
    assert.equal(url.searchParams.get('demo'), 'astra');
    assert.equal(url.searchParams.get('space'), 'play');
    assert.deepEqual(initialInstrument(url.searchParams.get('lens')).lens, lens);
    assert.equal(initialInstrument(url.searchParams.get('lens')).run.kind, 'idle');
  }
  assert.equal(base().message, '');
  for (const invalid of [
    '', '1.0.0.0.60.00000000#', '2.0.1.1.92.00000000', '1.3.1.1.92.00000000',
    '1.0.01.1.92.00000000', '1.0.101.1.92.00000000', '1.0.1.101.92.00000000',
    '1.0.1.1.59.00000000', '1.0.1.1.145.00000000', '1.0.1.1.92.00080000',
    '1.0.1.1.092.00000000', '1.0.1.1.92.00000', '1.0.1.1.92.' + '0'.repeat(900),
  ]) {
    assert.equal(readLens(invalid), null);
    assert.deepEqual(initialInstrument(invalid).lens, presets[0]);
    assert.match(initialInstrument(invalid).message, /参数有误/);
  }
});

test('Astra clamps pointer extremes, suppresses repeated drag tones and preserves the source tune', () => {
  const initial = base();
  let state = perform(initial, {type: 'point', x: -18, y: -5});
  assert.equal(state.lens.x, 0);
  assert.equal(state.lens.y, 0);
  assert.equal(state.lens.notes[0], 7);
  const hit = state.strike;
  state = perform(state, {type: 'point', x: 1, y: 2});
  assert.equal(state.strike, hit);
  state = perform(state, {type: 'point', x: 1, y: 2, press: true});
  assert.notEqual(state.strike, hit);
  assert.deepEqual(state.strike, hit);
  state = perform(state, {type: 'point', x: 123, y: 156});
  assert.equal(state.lens.notes[7], 0);
  state = perform(state, {type: 'note', beat: 0});
  assert.equal(state.lens.notes[0], 0);
  assert.deepEqual(initial.lens.notes, [0,2,3,5,4,2,1,3]);
  assert.deepEqual(perform(state, {type: 'reset'}), initial);
});

test('Astra can edit and switch sources during playback without losing the next beat', () => {
  let state = perform(base(), {type: 'loop'});
  assert.equal(state.strike.beat, 0);
  state = perform(state, {type: 'note', beat: 1});
  state = perform(state, {type: 'tempo', tempo: 120});
  state = perform(state, {type: 'film', film: 2});
  assert.equal(stepDelay(state.run, state.lens.tempo), 500);
  state = tick(state);
  assert.deepEqual(state.strike, {beat: 1, pitch: 3, film: 2});
  for (let i = 2; i < 17; i++) {
    state = tick(state);
    assert.equal(state.strike.beat, i % 8);
  }
  state = perform(state, {type: 'stop'});
  assert.equal(tick(state), state);
  assert.deepEqual(readLens(encodeLens(state.lens)), state.lens);
});

test('Persistent demo writes eight beats, honors a new destination, and revisits earlier mismatches', () => {
  let state = arrange(base(), 'slow');
  state = tick(tick(state));
  const first = state.lens.notes.slice(0, 3);
  assert.deepEqual(first, presets[2].notes.slice(0, 3));
  state = arrange(state, 'fast');
  assert.deepEqual(state.lens.notes.slice(0, 3), first);
  assert.equal(state.run.next, 4);
  assert.equal(state.lens.tempo, presets[1].tempo);
  const revisions = [];
  for (let i = 0; state.run.kind !== 'idle' && i < 16; i++) {
    state = tick(state);
    if (state.message.includes('修订')) revisions.push(state.strike.beat);
  }
  assert.deepEqual(revisions, [0, 1, 2]);
  assert.equal(state.run.kind, 'idle');
  assert.deepEqual(state.lens, presets[1]);
  assert.match(state.message, /核对/);
  assert.equal(tick(state), state);
});

test('An explicit stop, manual takeover, reset or mode switch invalidates all pending work', () => {
  for (const state of [tick(arrange(base(), 'fast')), cue(base(), 'note'), tick(cue(base(), 'tempo'))]) {
    for (const action of [
      {type: 'stop'}, {type: 'mode', mode: 'play'}, {type: 'reset'},
      {type: 'note', beat: 6}, {type: 'film', film: 2},
      {type: 'tempo', tempo: 74}, {type: 'point', x: 13, y: 15},
    ]) {
      const after = perform(state, action);
      assert.equal(after.run.kind, 'idle');
      assert.equal(tick(after), after);
      if (action.type === 'stop') assert.deepEqual(after.lens, state.lens);
    }
  }
});

test('Skydive demo aims first, follows a correction and can stop a moving tempo control', () => {
  const initial = base();
  let state = cue(initial, 'film');
  assert.equal(state.lens, initial.lens);
  assert.equal(cueLabels(state.lens).film, '换成云纹');
  state = tick(cue(state, 'note'));
  assert.equal(state.lens.film, 0);
  assert.equal(state.lens.notes[2], 5);
  assert.equal(state.strike.beat, 2);
  state = tick(cue(state, 'film'));
  assert.equal(state.lens.film, 1);
  const aiming = cue(state, 'tempo');
  const moving = tick(aiming);
  assert.equal(moving.lens.tempo, initial.lens.tempo + 6);
  assert.ok(stepDelay(aiming.run, 92) > stepDelay(moving.run, 92));
  const redirected = tick(cue(moving, 'film'));
  assert.equal(redirected.lens.tempo, moving.lens.tempo);
  assert.equal(redirected.lens.film, 2);
  for (let tempo = 60; tempo <= 144; tempo++) {
    let running = cue(perform(initial, {type: 'tempo', tempo}), 'tempo');
    for (let i = 0; i < 4; i++) {
      running = tick(running);
      assert.deepEqual(readLens(encodeLens(running.lens)), running.lens);
    }
    assert.equal(running.run.kind, 'idle');
    assert.equal(Math.abs(running.lens.tempo - tempo), 24);
  }
});

test('Each Astra texture has a local, attributed, verifiable museum image', async () => {
  const sources = await readFile(new URL('../public/assets/astra/SOURCES.md', import.meta.url), 'utf8');
  const hashes = [
    '4e84ac0ce7240d3c142e1ee53aef3d64d7be2f251d70767be56fef39d0ff127b',
    'ac15a1b9b5acd7db17ea30e4308a2a0b4b0157cc594256b8db645c144f868c31',
    '92e18a77a89d02c494d0c454f0b0a17ccbe9bea8629facc12b981ecf45c3fb80',
  ];
  for (const [index, {art, image}] of films.entries()) {
    const content = await readFile(new URL('../public/assets/astra/' + image, import.meta.url));
    assert.equal(createHash('sha256').update(content).digest('hex'), hashes[index]);
    assert.ok(sources.includes('https://www.clevelandart.org/art/' + art));
    assert.ok(sources.includes(image));
    const sample = perform(base(), {type: 'preset', index});
    assert.equal(sample.lens.film, index);
    assert.equal(sample.run.kind, 'loop');
  }
  assert.match(sources, /CC0/);
  const thumb = await readFile(new URL('../public/assets/astra/1976.1087.jpg', import.meta.url));
  assert.equal(createHash('sha256').update(thumb).digest('hex'), '5581704f51020f2c05ddfc9ca90861aefcb3c20245928e9105677d92bcb266b9');
});

test('An indigo print mirrors its 16 bits exactly, and the public link restores the stamp and edits', () => {
  for (let bit = 0; bit < 16; bit++) {
    const mask = 1 << bit;
    const state = initialInstrument(null, String(mask));
    assert.equal(state.source, 'indigo');
    assert.equal(state.indigo, mask);
    const x = bit % 4, y = Math.floor(bit / 4);
    let marked = 0;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const white = indigoWhite(mask, i, j);
      assert.equal(white, (i === x || i === 7-x) && (j === y || j === 7-y));
      if (white) marked++;
    }
    assert.equal(marked, 4);
    assert.equal(state.lens.notes[x], 2);
    assert.deepEqual(state.lens.notes, state.lens.notes.slice().reverse());
  }
  const print = initialInstrument(null, '65534');
  const edit = perform(print, {type: 'note', beat: 3});
  const params = new URL(shareLink('https://example.com', edit.lens, edit.indigo)).searchParams;
  const restored = initialInstrument(params.get('lens'), params.get('indigo'));
  assert.equal(restored.indigo, 65534);
  assert.deepEqual(restored.lens, edit.lens);
  assert.deepEqual(perform(edit, {type: 'reset'}).lens, printLens(65534));
  for (const stamp of ['0','-1','01','65535','65536','1.5','1e3','x','', '65534\n']) {
    assert.equal(initialInstrument(null, stamp).source, 'film', stamp);
  }
});

test('Exhibit import validates actual image headers, type, animation, dimensions and byte cap', async () => {
  const bytes = async (file) => new Uint8Array(await readFile(new URL('../public/assets/astra/' + file, import.meta.url))).buffer;
  const jpg = await bytes('1969.285.jpg');
  assert.deepEqual(checkPicture(jpg, 'image/jpeg'), {width: 2562, height: 3400});
  assert.deepEqual(checkPicture(await bytes('cover.webp'), 'image/webp'), {width: 1600, height: 900});
  assert.throws(() => checkPicture(jpg, 'image/png'));
  assert.throws(() => checkPicture(new TextEncoder().encode('<svg>' + ' '.repeat(100) + '</svg>').buffer, 'image/jpeg'));
  assert.throws(() => checkPicture(new ArrayBuffer(0), 'image/jpeg'));
  const png = new ArrayBuffer(50), fields = new DataView(png);
  [0x89504e47, 0x0d0a1a0a, 13, 0x49484452, 1024, 1024].forEach((v, i) => fields.setUint32(4 * i, v));
  assert.equal(checkPicture(png, 'image/png').width, 1024);
  fields.setUint32(37, 0x6163544c);
  assert.throws(() => checkPicture(png, 'image/png'), /动图/);
  fields.setUint32(37, 0x49444154);
  fields.setUint32(16, 9000);
  assert.throws(() => checkPicture(png, 'image/png'), /过大/);
  fields.setUint32(16, 5000);
  fields.setUint32(20, 5000);
  assert.throws(() => checkPicture(png, 'image/png'), /过大/);
  fields.setUint32(20, 100);
  assert.throws(() => checkPicture(png, 'image/png'), /太小/);
  await assert.rejects(openExhibit({size: 12 * 1024 * 1024 + 1}, new AbortController().signal), /超过/);
});

test('Brightness across eight strips becomes editable notes and cleared buffers retain no pixels', () => {
  const pixels = new Uint8ClampedArray(64 * 64 * 4);
  for (let p = 0; p < 64 * 64; p++) {
    const level = Math.floor((p % 64) / 8) * 30;
    pixels.fill(level, p * 4, p * 4 + 3);
  }
  assert.deepEqual(photoScore(pixels, 64), [0,1,2,3,4,5,6,7]);
  assert.deepEqual(photoScore(pixels.fill(127), 64), Array(8).fill(3));
  const image = {width: 1024, height: 1024};
  releasePhoto({texture: {image}});
  assert.deepEqual(image, {width:0, height:0});
});
