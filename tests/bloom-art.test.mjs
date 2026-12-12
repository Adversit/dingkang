import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fore, hind, paintWing, seeded} from '../lib/hub/bloom-wings.ts';
import {paintBody} from '../lib/hub/bloom-body.ts';
import {paintStreams} from '../lib/hub/bloom-streams.ts';
import {paintNebula} from '../lib/hub/bloom-nebula.ts';

// A recording surface checks generated geometry and colour data without a DOM or GPU.
// Hash calls incrementally so the scales and stars don't need a full in-memory trace.
function record(paint) {
  const hash = createHash('sha256');
  const stack = [], clips = [], curves = [], spots = [], dust = [];
  let scaleX = 1, ellipses = 0, cloud;
  function log(name, args) {
    for (const arg of args) {
      if (typeof arg === 'number') assert.ok(Number.isFinite(arg), name);
    }
    hash.update(JSON.stringify([name, ...args]));
  }
  const ctx = {
    canvas: {width: 96, height: 96},
    save() { stack.push(scaleX); },
    restore() {
      assert.ok(stack.length, 'canvas state underflow');
      scaleX = stack.pop();
    },
    scale(x) { scaleX *= x; },
    clip(path) { clips.push(path.d); },
    bezierCurveTo(...args) { curves.push([args[4] * scaleX, args[5]]); },
    translate(x, y) { spots.push([x, y]); },
    ellipse(x, y, w, h) {
      assert.ok(w >= 0 && h >= 0);
      ellipses++;
    },
    arc(x, y, r) {
      assert.ok(r >= 0);
      dust.push([x, y]);
    },
    createImageData(w, h) { return {data: new Uint8ClampedArray(4 * w * h)}; },
    putImageData(image) { cloud = image.data; },
  };
  const surface = new Proxy(ctx, {
    get(target, key) {
      if (key === 'canvas') return target.canvas;
      return (...args) => {
        log(key, args);
        if (key === 'createLinearGradient' || key === 'createRadialGradient') {
          return {addColorStop(offset, color) {
            assert.ok(offset >= 0 && offset <= 1);
            log('colorStop', [offset, color]);
          }};
        }
        return target[key]?.(...args);
      };
    },
    set(_, key, value) {
      if (key === 'globalAlpha') assert.ok(value >= 0 && value <= 1);
      log(key, [value]);
      return true;
    },
  });
  paint(surface);
  assert.equal(stack.length, 0, 'unrestored drawing state');
  return {signature: hash.digest('hex'), clips, spots, curves, ellipses, dust, cloud};
}

function replay(paint) {
  const first = record(paint);
  assert.equal(record(paint).signature, first.signature, 'recreating a texture changed the artwork');
  return first;
}

test('particle sampling is reproducible, bounded and distinct for independent seeds', () => {
  const sequence = seed => Array.from({length: 256}, seeded(seed));
  const sample = sequence(72);
  assert.deepEqual(sequence(72), sample);
  assert.notDeepEqual(sequence(73), sample);
  assert.ok(sample.every(n => n >= 0 && n < 1));
  assert.ok(Math.max(...sample) - Math.min(...sample) > 0.9);
});

test('fore and hind wings clip to distinct closed contours with ribs and eyes on opposite sides of the root', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'Path2D');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'Path2D', original);
    else delete globalThis.Path2D;
  });
  globalThis.Path2D = class { constructor(d) { this.d = d; } };
  assert.notEqual(fore, hind);
  for (const back of [false, true]) {
    const wing = replay(c => paintWing(c, back));
    const contour = back ? hind : fore;
    assert.deepEqual(wing.clips, [contour]);
    assert.match(contour, /^M\s+0\s+10\s+.*Z$/);
    const direction = back ? 1 : -1;
    assert.ok(wing.curves.some(([x, y]) => x > 150 && direction * y > 230), 'missing extended veins');
    assert.ok(wing.spots.length >= 3 && wing.spots.every(([x, y]) => x > 50 && direction * y > 0));
    assert.ok(wing.ellipses > 1000, 'missing iridescent scales');
  }
});

test('paired antennae mirror around the thorax and abdominal plates taper to the tail', () => {
  const {curves} = replay(paintBody);
  assert.ok(curves.every(([x, y]) => Math.abs(x) < 180 && Math.abs(y) < 320));
  const tips = curves.filter(([, y]) => y < -200);
  assert.ok(tips.some(([x]) => x > 70));
  for (const [x, y] of tips) assert.ok(tips.some(([u, v]) => u === -x && v === y));
  const plates = curves.filter(([x, y]) => x > 5 && y > 0).sort((a, b) => a[1] - b[1]);
  assert.ok(plates.length >= 6);
  assert.ok(plates.at(-1)[0] < plates[0][0]);
});

test('light streams fan outward and downward with dust in the right texture', () => {
  const {curves, dust} = replay(paintStreams);
  assert.ok(curves.filter(([x]) => x > 600).length > 20);
  assert.ok(curves.filter(([, y]) => y > 450).length > 20);
  assert.ok(dust.length > 500);
  assert.ok(dust.every(([x, y]) => x >= 0 && x <= 740 && y >= -100 && y <= 550));
});

test('nebula generates repeatable full-opacity gas with a dark centre and luminous ridges', () => {
  const {cloud} = replay(paintNebula);
  assert.equal(cloud.length, 96 * 96 * 4);
  const blue = cloud.filter((_, i) => i % 4 === 2);
  assert.ok(cloud.every((n, i) => i % 4 !== 3 || n === 255));
  assert.ok(Math.max(...blue) > blue[48 * 96 + 48] + 60);
});
