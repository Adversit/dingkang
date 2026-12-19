import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const data = file => readFileSync(new URL('../public/apps/xilizhuang-koutou/data/' + file, import.meta.url), 'utf8');
const raw = data('footprints.json');
const layer = JSON.parse(raw);
const roads = JSON.parse(data('roads.json'));
const byId = id => layer.buildings.find(f => f.id === id);

function areaAndCentre(points) {
  let area = 0, cx = 0, cy = 0;
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    const [u, v] = points[(i + 1) % points.length];
    const cross = x * v - y * u;
    cx += (x + u) * cross;
    cy += (y + v) * cross;
    area += cross;
  }
  return [area / 2, cx / (3 * area), cy / (3 * area)];
}

test('T62 ties the building release to its explicit sources and the current road frame', () => {
  assert.deepEqual(layer.origin, roads.origin);
  assert.deepEqual(layer.osmBounds, roads.osmBounds);
  assert.equal(layer.reviewSource, roads.version);
  assert.equal(layer.source, 'https://doi.org/10.6084/m9.figshare.28904453.v4');
  assert.equal(layer.contentLicense, 'https://creativecommons.org/licenses/by/4.0/');
  assert.equal(layer.license, 'https://opendatacommons.org/licenses/odbl/1-0/');
  const doc = data('FOOTPRINTS.txt');
  for (const source of [layer.source, layer.license, layer.contentLicense, '10.5281/zenodo.8174931',
    '10.34133/remotesensing.0138', '10.5194/essd-16-5357-2024', '© OpenStreetMap contributors',
    'waterOverlap', 'roadOverlap', 'heightM', 'estimatedHeightM']) assert.ok(doc.includes(source), source);
  assert.ok(Buffer.byteLength(raw) < 1024 * 1024);
});

test('T62 keeps the original polygon corners, positive area, location and missing survey heights', () => {
  const seen = new Set();
  const [lon, lat] = layer.origin;
  const sx = 111320 * Math.cos(lat * Math.PI / 180);
  const [west, south, east, north] = layer.osmBounds;
  let village = 0, town = 0, vertices = 0;
  for (const f of layer.buildings) {
    const key = f.id + '.' + f.part;
    assert.ok(Number.isInteger(f.id) && f.id > 0 && f.id <= 1653172);
    assert.ok(Number.isInteger(f.part) && f.part > 0);
    assert.ok(!seen.has(key));
    seen.add(key);
    assert.equal(f.heightM, null);
    assert.ok(Number.isFinite(f.estimatedHeightM) && f.estimatedHeightM > 0);
    assert.equal(new Set(f.points.map(p => p.join(','))).size, f.points.length);
    vertices += f.points.length;
    const [area, cx, cy] = areaAndCentre(f.points);
    assert.ok(area >= 1, key);
    for (const [x, y] of f.points) {
      assert.ok(west <= lon + x / sx && lon + x / sx <= east, key);
      assert.ok(south <= lat - y / 111320 && lat - y / 111320 <= north, key);
    }
    if (Math.hypot(cx, cy) <= 600) village++;
    const [tx, ty] = roads.places.town.xy;
    if (Math.hypot(cx - tx, cy - ty) <= 600) town++;
  }
  assert.deepEqual([seen.size, vertices, village, town], [2963, 15000, 117, 519]);
  assert.equal(byId(1604832).part, 2);
  assert.equal(byId(1617838).part, 3);
  // Independent source WGS84 corners from Figshare tile 2282, indexed by original SHP row.
  for (const [id, x, y, estimate] of [
    [1618664, 114.34039117471293, 38.59571718949677, 5.9],
    [1619652, 114.38487853101947, 38.606736368488704, 6.3],
  ]) {
    const f = byId(id);
    assert.equal(f.estimatedHeightM, estimate);
    assert.ok(Math.abs(f.points[0][0] - (x - lon) * sx) <= 0.005);
    assert.ok(Math.abs(f.points[0][1] - (lat - y) * 111320) <= 0.005);
  }
});

test('T62 marks review candidates without erasing or replacing their geometry', () => {
  const flagged = layer.buildings.filter(f => f.roadOverlap || f.waterOverlap);
  assert.equal(flagged.filter(f => f.roadOverlap).length, 11);
  assert.equal(flagged.filter(f => f.waterOverlap).length, 25);
  assert.equal(flagged.length, 36);
  for (const f of layer.buildings) for (const field of ['roadOverlap', 'waterOverlap']) {
    if (Object.hasOwn(f, field)) assert.equal(f[field], true);
  }
  assert.equal(byId(1602110).roadOverlap, true);
  assert.equal(byId(1618162).waterOverlap, true);
  assert.ok(areaAndCentre(byId(1618162).points)[0] > 22000);
  assert.equal(byId(1618664).roadOverlap, undefined);
});

const extraRaw = data('footprints-extra.json');
const extra = JSON.parse(extraRaw);

test('T62C the optional Overture supplement keeps source IDs and no survey or model heights', () => {
  assert.equal(extra.reviewSource, roads.version);
  assert.equal(extra.baseVersion, layer.version);
  assert.equal(extra.license, layer.license);
  assert.equal(extra.contentLicense, layer.contentLicense);
  assert.deepEqual(extra.origin, roads.origin);
  assert.deepEqual(extra.osmBounds, roads.osmBounds);
  const doc = data('FOOTPRINTS.txt');
  for (const term of [extra.source, 'Overture Maps Foundation', 'gersId', 'footprints-extra.json']) {
    assert.ok(doc.includes(term), term);
  }
  assert.ok(Buffer.byteLength(extraRaw) + Buffer.byteLength(raw) < 1024 * 1024);

  const ids = new Set();
  const [tx, ty] = roads.places.town.xy;
  const [lon, lat] = roads.origin;
  const [west, south, east, north] = roads.osmBounds;
  const sx = 111320 * Math.cos(lat * Math.PI / 180);
  let village = 0, town = 0, vertices = 0, previous = 2501468;
  for (const f of extra.buildings) {
    assert.equal(f.source, 'supplement');
    assert.ok(Number.isInteger(f.id) && f.id > previous && f.id <= 2501468 + 36461);
    previous = f.id;
    assert.equal(f.part, 1);
    assert.match(f.gersId, /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/);
    assert.ok(!ids.has(f.gersId));
    ids.add(f.gersId);
    assert.equal(f.heightM, null);
    assert.equal(f.estimatedHeightM, null);
    assert.equal(f.roadOverlap, undefined);
    assert.equal(f.waterOverlap, undefined);
    const [area, cx, cy] = areaAndCentre(f.points);
    assert.ok(area >= 1);
    vertices += f.points.length;
    for (const [x, y] of f.points) {
      assert.ok(west <= lon + x / sx && lon + x / sx <= east);
      assert.ok(south <= lat - y / 111320 && lat - y / 111320 <= north);
    }
    if (Math.hypot(cx, cy) <= 600) village++;
    if (Math.hypot(cx - tx, cy - ty) <= 600) town++;
  }
  assert.deepEqual([ids.size, vertices, village, town], [1120, 4884, 132, 178]);
  // Independent WGS84 source corners, one in each 600 m circle.
  for (const [id, gers, x, y] of [
    [2522534, '63f8ab3b-4239-48ae-8e02-3fe4cf431626', 114.3407719, 38.5957476],
    [2519873, '54ca3261-b84f-4e69-88b1-601330d3ce0c', 114.3855037, 38.60686],
  ]) {
    const f = extra.buildings.find(item => item.id === id);
    assert.equal(f.gersId, gers);
    assert.ok(Math.abs(f.points[0][0] - (x - lon) * sx) <= .005);
    assert.ok(Math.abs(f.points[0][1] - (lat - y) * 111320) <= .005);
  }
});

function bounds(f) {
  const ring = f.points.map(point => point.map(n => Math.round(n * 100)));
  const xs = ring.map(([x]) => x), ys = ring.map(([, y]) => y);
  const edges = ring.map((p, i) => [p, ring[(i + 1) % ring.length]]);
  return {f, edges, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys)};
}

function segmentHit([a, b], [c, d]) {
  const sign = ([x, y], [u, v], [s, t]) => Math.sign((u - x) * (t - y) - (v - y) * (s - x));
  for (const i of [0, 1]) {
    if (Math.max(a[i], b[i]) < Math.min(c[i], d[i]) || Math.max(c[i], d[i]) < Math.min(a[i], b[i])) return false;
  }
  return sign(a,b,c) * sign(a,b,d) <= 0 && sign(c,d,a) * sign(c,d,b) <= 0;
}

function contains(edges, [x, y]) {
  let count = 0;
  for (const [[a, b], [c, d]] of edges) {
    if ((b > y) !== (d > y) && x < a + (c - a) * (y - b) / (d - b)) count++;
  }
  return count % 2 === 1;
}

test('T62C no supplemental polygon intersects, touches, contains or sits in an earlier outline', () => {
  // Verify independently by ordered x bounds instead of the extractor’s tile grid.
  const shapes = [...layer.buildings, ...extra.buildings].map(bounds).sort((a,b) => a.left - b.left);
  let comparisons = 0;
  for (let i = 0; i < shapes.length; i++) {
    const a = shapes[i];
    for (let j = i + 1; j < shapes.length && shapes[j].left <= a.right; j++) {
      const b = shapes[j];
      if (!a.f.source && !b.f.source) continue;
      if (a.top > b.bottom || b.top > a.bottom) continue;
      comparisons++;
      const hit = a.edges.some(e => b.edges.some(s => segmentHit(e,s)))
        || contains(a.edges, b.edges[0][0]) || contains(b.edges, a.edges[0][0]);
      assert.ok(!hit, 'Overlap ' + a.f.id + ' with ' + b.f.id);
    }
  }
  assert.ok(comparisons > 0);
});
