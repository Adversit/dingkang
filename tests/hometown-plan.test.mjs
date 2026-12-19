import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorld} from '../public/apps/xilizhuang-koutou/world.mjs';
import {createPlan} from '../public/apps/xilizhuang-koutou/fair/geo-plan.mjs';

const data = new URL('../public/apps/xilizhuang-koutou/data/', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, data), 'utf8'));
const world = createWorld(read('roads.json'));
const buildings = read('footprints.json').buildings;
const supplement = read('footprints-extra.json').buildings;
const overview = {x: 2000, z: -1800, width: 390, height: 740, mpp: 13};
const ink = '#19394b', ember = '#f2643e';

class RecordedPath {
  segments = [];
  moveTo(x, z) { this.segments.push([[x, z]]); }
  lineTo(x, z) { this.segments.at(-1).push([x, z]); }
  closePath() {}
  rect() {}
}

// Capture geometry sent to Canvas, including coordinates *before* rasterization.
// The separate Chrome run checks real drawing, clipping, texture and transitions.
function surface() {
  const renders = [], matrix = [], images = [];
  let image;
  function sheet() {
    const canvas = {width: 0, height: 0, ownerDocument: {createElement: sheet}, getContext: () => c};
    const c = {
      canvas,
      createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}),
      putImageData(pixels) { if (canvas.width === 1200) image = pixels.data; },
      createLinearGradient: () => ({addColorStop() {}}),
      setTransform(...m) { matrix.push(m); },
      fill(path) {
        if (path) renders.push({path, style: c.fillStyle});
      },
      stroke(path) {
        if (path) renders.push({path, style: c.strokeStyle, width: c.lineWidth});
      },
      fillText() { assert.fail('labels belong to the host'); },
      strokeText() { assert.fail('labels belong to the host'); },
      drawImage(source, ...args) { images.push({source, args}); }, fillRect() {}, save() {}, restore() {}, scale() {}, translate() {},
      arc() {}, ellipse() {}, beginPath() {}, clip() {}, moveTo() {}, lineTo() {},
      quadraticCurveTo() {}, setLineDash() {},
    };
    return canvas;
  }
  return {canvas: sheet(), renders, matrix, images, pixels: () => image};
}

const saved = ['Path2D', 'devicePixelRatio'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
test.before(() => { globalThis.Path2D = RecordedPath; });
test.after(() => {
  for (const [key, descriptor] of saved) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else delete globalThis[key];
  }
});

test('T62E keeps the whole route, road edges and shoreline in the original east/south metre frame', () => {
  const {canvas, renders} = surface();
  const plan = createPlan(canvas, world, [], null);
  plan.draw(overview);
  const route = renders.at(-1);
  assert.equal(route.style, ember);
  assert.equal(renders.at(-2).style, ink);
  assert.equal(route.path, renders.at(-2).path);
  assert.equal(route.path.segments[0].length, 127);
  assert.deepEqual(route.path.segments, [world.route.map(p => [p.x, p.y])]);
  const original = world.edges.map(({a, b}) => [[a.x, a.y], [b.x, b.y]]);
  const roads = renders.filter(op => op.style === '#725537bd').flatMap(op => op.path.segments);
  assert.equal(roads.length, 891);
  assert.deepEqual(roads.sort(), original.sort());
  const shore = renders.find(op => op.style === '#215948cc');
  assert.deepEqual(shore.path.segments, world.data.reservoir.rings);
  plan.dispose();
});

test('T62E route fits DPR changes, both endpoints and CSS scales without a half-cell shift', () => {
  const {canvas, renders, matrix} = surface();
  const plan = createPlan(canvas, world, [], null);
  const first = world.route[0], last = world.route.at(-1);
  for (const [ratio, mpp, width, height, point] of [
    [1, 26, 320, 568, first], [1.25, 7.35, 801, 391, last],
    [2, .14, 390, 740, first], [3, .33, 1440, 900, last],
  ]) {
    globalThis.devicePixelRatio = ratio;
    plan.draw({x: point.x, z: point.y, mpp, width, height});
    assert.equal(canvas.width, Math.round(width * Math.min(2, ratio)));
    assert.equal(canvas.height, Math.round(height * Math.min(2, ratio)));
    const [sx, syx, sxy, sy, tx, ty] = matrix.at(-1);
    assert.equal(syx, 0);
    assert.equal(sxy, 0);
    for (const [x, z] of renders.at(-1).path.segments[0]) {
      const u = (sx * x + tx) * width / canvas.width;
      const v = (sy * z + ty) * height / canvas.height;
      assert.ok(Math.abs(u - (width / 2 + (x - point.x) / mpp)) < 1e-8);
      assert.ok(Math.abs(v - (height / 2 + (z - point.y) / mpp)) < 1e-8);
    }
    const outer = renders.at(-2).width / mpp, inner = renders.at(-1).width / mpp;
    assert.ok(outer >= 7 && outer <= 11 && inner >= 4 && inner <= 7.001);
    assert.ok(outer - inner >= 2.99);
  }
  plan.dispose();
});

test('T62E draws the full footprint layer including corners, keeps same IDs from another source, and never adds height', () => {
  const {canvas, renders} = surface();
  const extra = {id: buildings[0].id, part: buildings[0].part, points: [[0, 0], [9, 0], [9, 7], [0, 7]],
    heightM: null, estimatedHeightM: null, source: 'supplement'};
  const both = [...buildings, ...supplement, extra];
  const original = structuredClone(both);
  const plan = createPlan(canvas, world, both, null);
  plan.draw({...overview, width: 920, height: 820});
  const filled = renders.filter(op => !op.width && typeof op.style === 'string');
  const coords = filled.flatMap(op => op.path.segments).map(points => JSON.stringify(points));
  assert.equal(coords.length, 4084);
  assert.deepEqual(coords.sort(), original.map(b => JSON.stringify(b.points)).sort());
  const extras = filled.filter(op => op.style === '#afa99f').flatMap(op => op.path.segments);
  assert.deepEqual(extras.map(p => JSON.stringify(p)).sort(),
    [...supplement, extra].map(f => JSON.stringify(f.points)).sort());
  const conflicts = filled.filter(op => op.style === '#d1bfa0').flatMap(op => op.path.segments);
  assert.equal(conflicts.length, buildings.filter(f => f.waterOverlap || f.roadOverlap).length);
  assert.deepEqual(both, original);
  plan.dispose();
});

test('T62E paints 10 m cells by class, lights the slope and leaves water flat when a DEM is present', () => {
  const cover = new Uint8ClampedArray(1200 * 1200).fill(40);
  cover.set([10, 30, 40, 50, 60, 80]);
  // A 3 m rise per 30 m eastward faces the north-west light source.
  const elevation = Uint16Array.from({length: 401 * 401}, (_, i) => 1800 + (i % 401) * 30);
  const flat = surface(), shaded = surface();
  const a = createPlan(flat.canvas, world, [], cover);
  const b = createPlan(shaded.canvas, world, [], cover, elevation);
  const color = (target, i) => [...target.pixels().slice(4 * i, 4 * (i + 1))];
  const [tree, grass, crop, roof, soil, water] = Array.from({length: 6}, (_, i) => color(flat, i));
  assert.ok(tree[0] < grass[0] && grass[1] > grass[0]);
  assert.ok(crop[0] > crop[2] && roof[0] > roof[1] && soil[0] > soil[2]);
  assert.ok(water[0] < water[2] && water[2] < water[1]);
  assert.deepEqual(color(shaded, 5), water);
  assert.ok(color(shaded, 2)[0] > crop[0]);
  assert.equal(color(shaded, 1200 * 1200 - 1)[3], 255);
  for (const [plan, target] of [[a, flat], [b, shaded]]) {
    plan.draw({...overview, x: -3870, z: -8390, mpp: .14});
    assert.deepEqual(target.images[0].args, [0, 0, 7, 8, -3900, -8400, 70, 80]);
    const base = target.images[0].source;
    plan.draw({...overview, x: 8700, z: 4500, mpp: .14});
    assert.equal(target.images.filter(image => image.source === base).length, 1);
    plan.dispose();
  }
});

test('T62E has no hidden drawing, can dispose twice, and reports an unavailable context', () => {
  assert.throws(() => createPlan({getContext: () => null}, world, [], null), /二维/);
  const {canvas, matrix, renders} = surface();
  const plan = createPlan(canvas, world, [], null);
  for (const override of [{width: 0}, {height: 0}, {mpp: 0}]) plan.draw({...overview, ...override});
  assert.equal(matrix.length, 0);
  assert.equal(canvas.width, 0);
  plan.draw(overview);
  const count = renders.length;
  assert.ok(count > 0);
  plan.dispose();
  plan.dispose();
  plan.draw({...overview, width: 720});
  assert.equal(renders.length, count);
  assert.equal(matrix.length, 2);
});
