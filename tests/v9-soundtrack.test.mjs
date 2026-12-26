import test from 'node:test';
import assert from 'node:assert/strict';
import {score, wav} from '../components/motion-studio/soundtrack.ts';

const rate = 48000;
const rms = (samples, from = 0, to = 8) => {
  const part = samples.subarray(Math.round(from * rate), Math.round(to * rate));
  return Math.sqrt(part.reduce((sum, sample) => sum + sample * sample, 0) / part.length);
};

for (const [template, seed] of [['paper', 23], ['harbor', 54], ['orbit', 89], ['showcase', 31], ['gift', 62]]) {
  test(template + ' plays for eight seconds with headroom, a phrase ending and a quiet seam', () => {
    const song = score(template, seed);
    assert.ok(song instanceof Float32Array);
    assert.equal(song.length, rate * 8);
    assert.equal(Math.abs(song[0]), 0);
    assert.equal(Math.abs(song.at(-1)), 0);
    let peak = 0, step = 0, sum = 0;
    for (let i = 0; i < song.length; i++) {
      peak = Math.max(peak, Math.abs(song[i]));
      step = Math.max(step, Math.abs(song[i] - (song[i-1] ?? 0)));
      sum += song[i];
    }
    assert.ok(peak > .35 && peak <= .9, 'finite peak with headroom: ' + peak);
    assert.ok(step < .24, 'sample discontinuity: ' + step);
    assert.ok(Math.abs(sum / song.length) < .001);
    assert.ok(rms(song) > .09 && rms(song) < .22);
    for (let i = 0; i < 7; i++) assert.ok(rms(song, i, i+1) > .03);
    assert.ok(rms(song, 7.96) < .001);
    if (template !== 'paper') {
      const before = rms(song, 4.92, 5);
      const contact = rms(song, 5, 5.08);
      assert.ok(contact > 1.5 * before, 'the reveal stands out from the lead-in');
      assert.ok(rms(song, 5, 5.005) > 2 * rms(song, 4.995, 5), 'attack inside the first 5 ms of the reveal');
    }
  });

  test(template + ' is repeatable, independent of earlier renders and sensitive to detail changes', () => {
    const first = score(template, 0);
    const alternate = score(template, 65535);
    assert.notDeepEqual(first.subarray(24000, 25000), alternate.subarray(24000, 25000));
    const repeat = score(template, 0);
    assert.notEqual(repeat.buffer, first.buffer);
    assert.deepEqual(first, repeat);
  });
}

test('four distinct compositions follow a shared eight-second timebase', () => {
  const songs = ['paper','harbor','orbit','showcase'].map(t => score(t, 32));
  songs.forEach((a, i) => {
    const b = songs[(i+1) % songs.length];
    const dot = a.reduce((sum, x, n) => sum + x*b[n], 0);
    assert.ok(Math.abs(dot / a.length / rms(a) / rms(b)) < .3);
  });
  assert.throws(() => score('invalid', 2), RangeError);
});

test('WAV is a little-endian 16-bit PCM file, with correct lengths and integer saturation', async () => {
  const samples = new Float32Array([-2, -1, -.5, 0, .5, 1, 2]);
  const blob = wav(samples);
  assert.equal(blob.type, 'audio/wav');
  const view = new DataView(await blob.arrayBuffer());
  const u32 = offset => view.getUint32(offset, true);
  const u16 = offset => view.getUint16(offset, true);
  const tag = i => String.fromCharCode(...new Uint8Array(view.buffer, i, 4));
  assert.deepEqual([tag(0), tag(8), tag(12), tag(36)], ['RIFF','WAVE','fmt ','data']);
  assert.equal(u32(4), blob.size-8);
  assert.deepEqual([u32(16),u16(20),u16(22),u32(24),u32(28),u16(32),u16(34),u32(40)],
    [16,1,1,48000,96000,2,16,14]);
  assert.deepEqual(Array.from(samples, (_, i) => view.getInt16(44+i*2, true)), [-32768,-32768,-16384,0,16384,32767,32767]);
  assert.equal(wav(new Float32Array()).size, 44);
  assert.throws(() => wav(new Float32Array([NaN])), RangeError);
});

test('the downloadable track preserves the score to one integer sample step', async () => {
  const song = score('harbor', 54);
  const file = wav(song);
  assert.equal(file.size, 768044);
  const view = new DataView(await file.arrayBuffer());
  for (let i = 0; i < song.length; i++) {
    assert.ok(Math.abs(song[i] - view.getInt16(44+i*2, true) / 32768) <= 1 / 32768);
  }
});
