import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createBuildings} from '../public/apps/xilizhuang-koutou/fair/geo-buildings.mjs';
import {decodeTerrain} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';

const layer = JSON.parse(readFileSync(new URL('../public/apps/xilizhuang-koutou/data/footprints.json', import.meta.url)));
const extra = JSON.parse(readFileSync(new URL('../public/apps/xilizhuang-koutou/data/footprints-extra.json', import.meta.url)));
const flat = () => 157;
const shape = (points, options = {}) => ({id: 17, part: 1, points, heightM: null, estimatedHeightM: 6, ...options});
const home = shape([[0, 0], [12, 0], [12, 6], [0, 6]]);
const near = (a, b, tolerance = .001) => assert.ok(Math.abs(a - b) < tolerance, a + ' differs from ' + b);
const groupNamed = (group, name) => group.children.filter(m => m.name.startsWith(name));
const project = ([x, , z]) => [x, z];

function vertices(m) {
  const attr = m.geometry.getAttribute('position');
  return Array.from({length: attr.count}, (_, i) => [attr.getX(i), attr.getY(i), attr.getZ(i)]);
}

function area(ring) {
  return Math.abs(ring.reduce((a, [x, y], i) => {
    const [u, v] = ring[(i + 1) % ring.length];
    return a + x * v - y * u;
  }, 0)) / 2;
}

function projectedArea(mesh) {
  const points = vertices(mesh).map(project);
  let total = 0;
  for (let k = 0; k < points.length; k += 3) total += area(points.slice(k, k + 3));
  return total;
}

test('T62B uses the local Three version and returns a static empty group before data arrives', () => {
  assert.equal(T.REVISION, '186');
  const group = createBuildings([], flat);
  assert.ok(group.isGroup);
  assert.equal(group.children.length, 0);
  assert.throws(() => createBuildings([home], () => NaN), /finite height/);
});

test('T62B roofs follow the source outline after rotating and translating in the metre frame', () => {
  const points = home.points.map(([x, z]) => [3800 + .8*x - .6*z, -1200 + .6*x + .8*z]);
  const f = shape(points);
  const original = structuredClone(f);
  const g = createBuildings([f], flat);
  assert.deepEqual(f, original);
  assert.equal(g.userData.buildings.gabled, 1);
  const [roof] = groupNamed(g, 'Roofs');
  const top = vertices(roof);
  near(projectedArea(roof), area(points), .01);
  for (const [x, z] of points) assert.ok(top.some(([a, , b]) => Math.hypot(x-a, z-b) < .001));
  near(Math.max(...top.map(p => p[1])), 163);
  const ridge = top.filter(([, y]) => y > 162.99);
  for (const [x, , z] of ridge) near(.8 * (z + 1200) - .6 * (x - 3800), 3);
  const [wall] = groupNamed(g, 'Walls');
  const normal = wall.geometry.getAttribute('normal');
  const cx = points.reduce((s, p) => s + p[0], 0) / points.length;
  const cz = points.reduce((s, p) => s + p[1], 0) / points.length;
  vertices(wall).forEach(([x, , z], i) => {
    near(normal.getY(i), 0);
    assert.ok(normal.getX(i) * (x - cx) + normal.getZ(i) * (z - cz) > 0);
  });
});

test('T62B the notch of an L-shaped building stays open; height is independent of its width', () => {
  const f = shape([[0, 0], [12, 0], [12, 5], [4, 5], [4, 15], [0, 15]], {estimatedHeightM: 9.4});
  const g = createBuildings([f], flat);
  const [roof] = groupNamed(g, 'Roofs');
  near(projectedArea(roof), 100);
  const top = vertices(roof);
  for (let k = 0; k < top.length; k += 3) {
    const tri = top.slice(k, k+3);
    assert.ok(tri.reduce((sum, p) => sum + p[0], 0) / 3 <= 4 || tri.reduce((sum, p) => sum + p[2], 0) / 3 <= 5);
  }
  for (const p of top) near(p[1], 166.4);
});

test('T62B sloping terrain contacts all exterior walls with buried skirts and no multiplied height', () => {
  const slope = (x, z) => 140 + .56 * x + .13 * z;
  const g = createBuildings([home], slope);
  const bottom = vertices(groupNamed(g, 'Walls')[0]).filter(([x, y, z]) => y < slope(x, z));
  for (const [x, z] of home.points) assert.ok(bottom.some(([a, , b]) => x === a && z === b));
  for (const [x, y, z] of bottom) near(slope(x, z) - y, .32);
  const heights = vertices(groupNamed(g, 'Roofs')[0]).map(([x, y, z]) => y - slope(x, z));
  near(Math.max(...heights), 6);
  assert.ok(Math.min(...heights) > 4);
});

test('T62B review areas, questionable fragments and unknown heights stay shallow on the terrain', () => {
  const features = [{...home, waterOverlap: true}, {...home, roadOverlap: true},
    {...home, estimatedHeightM: null}, shape([[0, 0], [5, 0], [5, 1], [0, 1]], {estimatedHeightM: 24})];
  const g = createBuildings(features, flat);
  assert.deepEqual(g.userData.review, {water: 1, road: 1, missing: 1, thin: 1, schematic: 0});
  assert.equal(g.children.length, 1);
  assert.equal(g.children[0].castShadow, false);
  near(projectedArea(g.children[0]), 3 * 72 + 5);
  for (const [, y] of vertices(g.children[0])) near(y, 157.08);
  const schematic = {...home, source: 'supplement', estimatedHeightM: null};
  const preview = createBuildings([schematic], flat);
  assert.equal(preview.userData.review.schematic, 1);
  for (const [, y] of vertices(groupNamed(preview, 'Roofs')[0])) assert.ok(y > 157 && y <= 158.66);
  assert.equal(schematic.estimatedHeightM, null);
  assert.equal(schematic.heightM, null);
  const wall = groupNamed(preview, 'Walls')[0].geometry.attributes.uv;
  for (let i = 0; i < wall.count; i++) assert.ok(wall.getX(i) < .03, 'supplements use plain walls');
  const flooded = createBuildings([{...schematic, waterOverlap: true}], flat);
  assert.equal(flooded.userData.review.water, 1);
  assert.equal(flooded.userData.review.schematic, 0);
});

test('T62B small high-aspect fragments stay legible without suppressing a larger tall footprint', () => {
  const needle = layer.buildings.find(f => f.id === 1617315);
  const larger = shape([[0, 0], [4, 0], [4, 15], [0, 15]], {estimatedHeightM: 28.8});
  const g = createBuildings([needle, larger], flat);
  assert.equal(g.userData.review.thin, 1);
  assert.equal(needle.estimatedHeightM, 28.8);
  near(projectedArea(groupNamed(g, 'Review')[0]), area(needle.points), .005);
  const roofs = groupNamed(g, 'Roofs')[0];
  near(projectedArea(roofs), 60);
  for (const [, y] of vertices(roofs)) near(y - 157, 28.8);
});

function checkBudget(buildings, supplementary) {
  const g = createBuildings(buildings, (x,z) => 150 + 2 * Math.sin(x / 22) + .009 * z);
  assert.equal(g.userData.review.schematic, supplementary);
  const {gabled, flat, low} = g.userData.buildings;
  assert.equal(gabled + flat + low, buildings.length);
  assert.equal(g.userData.buildings.low, 292);
  assert.equal(g.userData.review.water, 25);
  assert.equal(g.userData.review.road, 11);
  assert.equal(g.userData.review.thin, 256);
  assert.ok(g.children.length <= 24);
  const materials = new Set(g.children.map(m => m.material));
  const textures = new Set([...materials].map(m => m.map).filter(Boolean));
  assert.ok(materials.size <= 3 && textures.size <= 2);
  for (const map of textures) assert.ok(map.isDataTexture && map.generateMipmaps && map.colorSpace === T.SRGBColorSpace);
  let total = 0, projected = 0;
  for (const m of g.children) {
    assert.ok(m.material.isMeshLambertMaterial && m.receiveShadow && m.frustumCulled);
    assert.ok(m.geometry.boundingSphere.radius > 0);
    const {position, color, normal, uv} = m.geometry.attributes;
    assert.equal(position.count, color.count);
    assert.equal(position.count, normal.count);
    if (m.castShadow) assert.equal(uv.count, position.count);
    total += position.count / 3;
    const up = !m.name.startsWith('Walls');
    if (up) projected += projectedArea(m);
    for (let i = 0; i < normal.count; i += 3) {
      const x = normal.getX(i), y = normal.getY(i), z = normal.getZ(i);
      if (!(Math.hypot(x,y,z) > .99) || (up && y <= 0)) assert.fail('Bad normal in ' + m.name + ' at ' + i);
    }
    for (const a of Object.values(m.geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
  }
  const areaSum = buildings.reduce((sum, f) => sum + area(f.points), 0);
  near(projected, areaSum, areaSum * .00002);
  assert.ok(total < 120000);
}

test('T62B the complete layer shares materials and stays within the mobile geometry budget', () => {
  checkBudget(layer.buildings, 0);
});

test('T62C both full layers preserve their footprint area and stay within the same draw budget', () => {
  const before = JSON.stringify(extra);
  checkBudget([...layer.buildings, ...extra.buildings], 1120);
  assert.equal(JSON.stringify(extra), before);
});

// A planar face and a terrain triangle have linear height difference. All extrema
// are at face corners, intersections with terrain edges, or enclosed DEM vertices.
function edgeClearances(a, b, groundAt, step, inspect) {
  const [x, y, z] = a;
  const dx = b[0] - x, dy = b[1] - y, dz = b[2] - z;
  inspect(y - groundAt(x, z));
  inspect(b[1] - groundAt(b[0], b[2]));
  for (const [start, delta] of [[x, dx], [z, dz], [x + z, dx + dz]]) {
    if (!delta) continue;
    let grid = Math.ceil(Math.min(start, start + delta) / step) * step;
    while (grid < Math.max(start, start + delta)) {
      const t = (grid - start) / delta;
      inspect(y + t * dy - groundAt(x + t * dx, z + t * dz));
      grid += step;
    }
  }
}

function interiorClearances([a, b, c], groundAt, step, inspect) {
  const first = k => Math.ceil(Math.min(a[k], b[k], c[k]) / step) * step;
  const last = k => Math.max(a[k], b[k], c[k]);
  const cross = (p, q, r) => (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]);
  const signed = cross(a, b, c);
  assert.ok(signed < 0, 'inverted or degenerate face');
  for (let x = first(0); x <= last(0); x += step) {
    for (let z = first(2); z <= last(2); z += step) {
      const v = [x, 0, z];
      const s = cross(v, b, c) / signed, t = cross(a, v, c) / signed, u = 1 - s - t;
      if (s >= 0 && t >= 0 && u >= 0) inspect(s * a[1] + t * b[1] + u * c[1] - groundAt(x, z));
    }
  }
}

test('T62C actual XKT1 terrain covers every skirt and never cuts through a roof or low patch', () => {
  const raw = readFileSync(new URL('../public/apps/xilizhuang-koutou/data/terrain.bin', import.meta.url));
  const {groundAt} = decodeTerrain(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), layer.origin);
  const step = raw.readUInt16LE(12);
  assert.equal(step, 30);
  const g = createBuildings([...layer.buildings, ...extra.buildings], groundAt);
  let feet = 0, roofs = 0, patches = 0, triangles = 0;
  const buried = d => { near(d, -.32); feet++; };
  const clear = d => { assert.ok(d > 0, 'roof intersects hill at ' + d); roofs++; };
  const low = d => { near(d, .08); patches++; };
  for (const mesh of g.children) {
    const points = vertices(mesh);
    triangles += points.length / 3;
    const walls = mesh.name.startsWith('Walls');
    const check = mesh.name.startsWith('Roofs') ? clear : low;
    const below = ([x, y, z]) => y < groundAt(x, z);
    for (let i = 0; i < points.length; i += 3) {
      const tri = points.slice(i, i + 3);
      for (let j = 0; j < 3; j++) {
        const a = tri[j], b = tri[(j + 1) % 3];
        if (!walls) edgeClearances(a, b, groundAt, step, check);
        else if (below(a) && below(b)) edgeClearances(a, b, groundAt, step, buried);
      }
      if (!walls) interiorClearances(tri, groundAt, step, check);
    }
  }
  assert.ok(feet > 40000 && roofs > 40000 && patches > 1000);
  assert.ok(triangles < 120000);
});
