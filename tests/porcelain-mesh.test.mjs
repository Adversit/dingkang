import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Vector3, Mesh, MeshPhysicalMaterial } from 'three';
import { presets } from '../lib/astra/instrument.ts';
import { vessel } from '../lib/porcelain/vessel.ts';
import { glb, stl } from '../lib/porcelain/model-export.ts';

const designs = [
  { shape: 'plum', height: 180, diameter: 112, mouth: 34.8, wall: 3.6, belly: [.57, .82] },
  { shape: 'pear', height: 160, diameter: 106.8, mouth: 53.2, wall: 3.6, belly: [.21, .45] },
  { shape: 'bowl', height: 100, diameter: 190, mouth: 176, wall: 4.8, belly: [.47, .79] },
];
const near = (a, b, delta = .0001) => assert.ok(Math.abs(a - b) < delta, [a, b, delta].join(' '));
const cols = 193;
const steps = cols - 1;
const radius = (p, i) => Math.hypot(p.getX(i), p.getZ(i)) * 1000;
const input = presets[0].notes;

function checkTopology(geometry) {
  const { position, normal } = geometry.attributes;
  const index = geometry.index.array;
  const count = position.count;
  const ids = new Uint32Array(count);
  const welded = new Map();
  for (let i = 0; i < count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].join(',');
    if (!welded.has(key)) welded.set(key, welded.size);
    ids[i] = welded.get(key);
  }
  assert.equal(welded.size, (count - 2) / cols * steps + 2);
  const directions = new Set();
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3();
  let signed = 0;
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(position, index[i]);
    b.fromBufferAttribute(position, index[i + 1]);
    c.fromBufferAttribute(position, index[i + 2]);
    const cross = b.sub(a).cross(c.sub(a));
    assert.ok(cross.lengthSq() > 1e-22);
    signed += a.dot(cross);
    cross.normalize();
    for (let j = 0; j < 3; j++) {
      const vertex = index[i + j];
      assert.ok(n.fromBufferAttribute(normal, vertex).dot(cross) > .9);
      directions.add(ids[vertex] * count + ids[index[i + (j + 1) % 3]]);
    }
  }
  assert.equal(directions.size, index.length, 'one use per directed edge');
  for (const pair of directions) assert.ok(directions.has(pair % count * count + Math.floor(pair / count)));
  assert.equal(welded.size - directions.size / 2 + index.length / 3, 2);
  assert.ok(signed > 0);
  return signed / 6;
}

function pointSegment(x, y, a, b, c, d) {
  const u = c - a, v = d - b;
  const t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v)));
  return (x - a - t * u) ** 2 + (y - b - t * v) ** 2;
}

// Every ray bounds a wedge. Neighboring wedges meet only on their shared ray.
// Within a wedge, disjoint projected boxes rule out non-adjacent strip crossings.
function checkSection(geometry, design) {
  const p = geometry.attributes.position;
  const profileSize = (p.count - 2) / cols + 2;
  const vertexAt = (i, j) => i === 0 ? 0 : i === profileSize - 1 ? p.count - 1 : 1 + (i - 1) * cols + j;
  const y = Array.from({ length: profileSize }, (_, i) => p.getY(vertexAt(i, 0)) * 1000);
  const top = y.indexOf(Math.max(...y));
  const candidates = [];
  const wallPairs = [];
  const onWall = h => h >= 9.999 && h <= design.height - design.wall / 2 + .0001;
  for (let a = 0; a < y.length - 1; a++) {
    for (let b = a + 2; b < y.length - 1; b++) {
      const gap = Math.max(Math.min(y[a], y[a + 1]), Math.min(y[b], y[b + 1]))
        - Math.min(Math.max(y[a], y[a + 1]), Math.max(y[b], y[b + 1]));
      if (gap <= 0) candidates.push([a, b]);
      if (a < top && b > top && gap < design.wall + .001 &&
          onWall(y[a]) && onWall(y[a + 1]) && onWall(y[b]) && onWall(y[b + 1])) wallPairs.push([a, b]);
    }
  }
  // A fluted rim can overlap in projection onto the sector bisector alone.
  // For those pairs look for a separating plane normal to an actual rim chord.
  // Each projected triangle lies completely between the extrema of its corners.
  function separatedByChord(a, b, j) {
    const ring = i => [vertexAt(i, j), vertexAt(i, j + 1)];
    const cornersA = [...ring(a), ...ring(a + 1)];
    const cornersB = [...ring(b), ...ring(b + 1)];
    for (const i of [a, a + 1, b, b + 1]) {
      const [u, v] = ring(i);
      const nx = p.getZ(v) - p.getZ(u);
      const nz = p.getX(u) - p.getX(v);
      const project = k => p.getX(k) * nx + p.getZ(k) * nz;
      const one = cornersA.map(project), two = cornersB.map(project);
      if (Math.max(...one) < Math.min(...two) || Math.max(...two) < Math.min(...one)) return true;
    }
    return false;
  }
  near(y[profileSize - 1] - y[0], 4.7);
  const low = new Float64Array(profileSize), high = new Float64Array(profileSize);
  const r = new Float64Array(profileSize);
  let minSq = Infinity;
  for (let j = 0; j < steps; j++) {
    const mid = Math.PI * 2 * ((j + .5) / steps - .5);
    const sx = Math.sin(mid), sz = Math.cos(mid);
    for (let i = 0; i < y.length; i++) {
      const left = vertexAt(i, j), right = vertexAt(i, j + 1);
      r[i] = radius(p, left);
      const x = p.getX(left) * sx + p.getZ(left) * sz;
      const z = p.getX(right) * sx + p.getZ(right) * sz;
      low[i] = Math.min(x, z);
      high[i] = Math.max(x, z);
      if (i > 0 && i < y.length - 1) assert.ok(low[i] > 0);
    }
    for (const [a, b] of candidates) {
      const aMax = Math.max(high[a], high[a + 1]), bMax = Math.max(high[b], high[b + 1]);
      const aMin = Math.min(low[a], low[a + 1]), bMin = Math.min(low[b], low[b + 1]);
      if (!(aMax < bMin || bMax < aMin || separatedByChord(a, b, j)))
        assert.fail([design.shape, 'overlapping strips', j, a, b].join(' '));
    }
    for (const [a, b] of wallPairs) {
      minSq = Math.min(minSq,
        pointSegment(r[a], y[a], r[b], y[b], r[b + 1], y[b + 1]),
        pointSegment(r[a + 1], y[a + 1], r[b], y[b], r[b + 1], y[b + 1]),
        pointSegment(r[b], y[b], r[a], y[a], r[a + 1], y[a + 1]),
        pointSegment(r[b + 1], y[b + 1], r[a], y[a], r[a + 1], y[a + 1]));
    }
  }
  return Math.sqrt(minSq);
}

for (const design of designs) {
  const { shape, height, diameter, mouth, wall, belly } = design;
  test(shape + ' has a real foot, lip and interior, a smooth UV seam and two complete material groups', () => {
    const geometry = vessel(shape, input);
    const { position: p, normal: n, uv } = geometry.attributes;
    const { groups, boundingBox: box } = geometry;
    assert.equal(groups.length, 2);
    assert.deepEqual(groups.map(g => g.materialIndex), [0, 1]);
    assert.equal(groups[0].start, 0);
    assert.equal(groups[0].count, groups[1].start);
    assert.equal(groups[1].start + groups[1].count, geometry.index.count);
    near(box.min.y, 0);
    near(box.max.y * 1000, height);
    assert.equal(n.getY(0), -1);
    assert.equal(n.getY(p.count - 1), 1);
    let width = 0, level = 0, contact = 0, crown = 0;
    for (let i = 0; i < p.count; i++) {
      near(uv.getY(i), p.getY(i) * 1000 / height, 1e-6);
      near(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)), 1, 1e-6);
      const d = 2 * radius(p, i);
      if (d > width) { width = d; level = uv.getY(i); }
      if (p.getY(i) === 0) contact++;
      if (uv.getY(i) === 1) {
        near(d, mouth - wall, shape === 'bowl' ? 5.601 : .0001);
        assert.ok(n.getY(i) > .999);
        crown++;
      }
    }
    assert.ok(width > diameter * .9 && width < diameter * 1.1);
    assert.ok(level >= belly[0] && level <= belly[1]);
    assert.equal(contact, cols * 2);
    assert.equal(crown, cols);
    for (let i = 1; i < p.count - 1; i += cols) {
      const front = i + steps / 2;
      assert.equal(uv.getX(i), 0);
      assert.equal(uv.getX(i + steps), 1);
      assert.equal(uv.getX(front), .5);
      assert.ok(p.getZ(front) > 0 && p.getX(front) === 0 && p.getX(front + 1) > 0);
      for (const get of ['getX', 'getY', 'getZ']) {
        assert.equal(p[get](i), p[get](i + steps));
        assert.equal(n[get](i), n[get](i + steps));
      }
    }
  });

  test(shape + ' keeps separated wall strips across all 192 wedges, presets and extreme melodies', () => {
    const melodies = [...presets.map(preset => preset.notes), Array(8).fill(7), Array(8).fill(0),
      [0, 7, 0, 7, 0, 7, 0, 7], [7, 7, 7, 7, 0, 0, 0, 0], [0, 0, 0, 0, 7, 7, 7, 7]];
    let seed = 659;
    for (let i = 0; i < 4; i++)
      melodies.push(Array.from({ length: 8 }, () => ((seed = (1664525 * seed + 1013904223) >>> 0) >>> 29)));
    const minimum = Math.min(...melodies.map(notes => checkSection(vessel(shape, notes), design)));
    assert.ok(minimum > wall * .8 && minimum <= wall + .001, shape + ' ' + minimum);
    console.log(shape, 'minimum sampled meridian thickness (mm)', minimum.toFixed(3));
  });

  test(shape + ' produces one welded shell and an exact Z-up STL at millimeter scale', async () => {
    const geometry = vessel(shape, input);
    const original = checkTopology(geometry);
    const blob = await stl(geometry);
    assert.equal(blob.type, 'model/stl');
    const buffer = await blob.arrayBuffer();
    assert.match(new TextDecoder().decode(buffer.slice(0, 80)), /millimeters \(mm\).*Z up/);
    const data = new DataView(buffer);
    const triangles = data.getUint32(80, true);
    assert.equal(triangles * 3, geometry.index.count);
    assert.equal(blob.size, 84 + triangles * 50);
    const p = geometry.attributes.position;
    const f = offset => data.getFloat32(offset, true);
    let volume6 = 0, minZ = Infinity, maxZ = -Infinity;
    const [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    const vertices = [a, b, c];
    for (let i = 0; i < triangles; i++) {
      const offset = 84 + i * 50;
      for (let j = 0; j < 3; j++) {
        const base = offset + 12 + j * 12;
        const v = vertices[j].set(f(base), f(base + 4), f(base + 8));
        const index = geometry.index.getX(i * 3 + j);
        assert.ok(v.x === Math.fround(p.getX(index) * 1000));
        assert.ok(v.y === Math.fround(-p.getZ(index) * 1000));
        assert.ok(v.z === Math.fround(p.getY(index) * 1000));
        minZ = Math.min(minZ, v.z);
        maxZ = Math.max(maxZ, v.z);
      }
      const cross = b.sub(a).cross(c.sub(a));
      volume6 += a.dot(cross);
      n.set(f(offset), f(offset + 4), f(offset + 8));
      assert.ok(cross.normalize().dot(n) > .9999);
    }
    near(minZ, 0);
    near(maxZ, height);
    near(volume6 / 6e9, original, 1e-9);
    console.log(shape, 'STL triangles', triangles, 'shell cm³', (volume6 / 6000).toFixed(3));
  });
}

test('the eight petals start at +Z, respond individually and preserve a common lip height', () => {
  const flat = Array(8).fill(0);
  const low = vessel('bowl', flat);
  const crown = low.attributes.uv.array.findIndex((v, i) => i % 2 === 1 && v === 1) >> 1;
  const crest = i => crown + (i + 4) % 8 * (steps / 8);
  assert.equal(low.attributes.uv.getX(crest(0)), .5);
  for (let i = 0; i < 8; i++) {
    const g = vessel('bowl', flat.map((n, j) => j === i ? 7 : n));
    for (let j = 0; j < 8; j++) {
      const p = g.attributes.position;
      const peak = radius(p, crest(j));
      near(peak - radius(low.attributes.position, crest(j)), j === i ? .9 : 0);
      near(p.getY(crest(j)), .1);
      assert.ok(peak - radius(p, crest(j) + steps / 16) > 3.7);
    }
  }
});

test('each beat affects the body without altering the foot or nominal height', () => {
  const positions = notes => vessel('plum', notes).attributes.position.array;
  const original = positions(input);
  assert.deepEqual(original, positions([...input]));
  for (const i of input.keys()) {
    const notes = [...input];
    notes[i] = (notes[i] + 4) % 8;
    const changed = positions(notes);
    assert.notDeepEqual(original, changed);
    for (let v = 0; v < original.length; v += 3) {
      assert.equal(changed[v + 1], original[v + 1]);
      if (original[v + 1] <= .01) assert.equal(changed[v], original[v]);
    }
  }
  assert.throws(() => vessel('other', input), RangeError);
  for (const invalid of [[], input.slice(0, 7), [...input, 1], ...[NaN, -1, 8, 1.5].map(n => [n, ...input.slice(1)])])
    assert.throws(() => vessel('pear', invalid), RangeError);
});

test('export rejects an empty shell, holes, collapsed triangles and repeated faces', async () => {
  await assert.rejects(stl(new BufferGeometry()), /完整/);
  const body = vessel('bowl', input);
  body.index.array[0] = body.index.array[1];
  await assert.rejects(stl(body), /退化/);
  const duplicate = vessel('pear', input);
  duplicate.index.array.copyWithin(0, 3, 6);
  await assert.rejects(stl(duplicate), /重复面/);
  const hole = vessel('plum', input);
  hole.setIndex(Array.from(hole.index.array.slice(3)));
  await assert.rejects(stl(hole), /闭合/);
  const inverted = vessel('bowl', input);
  for (let i = 0; i < inverted.index.count; i += 3) {
    const a = inverted.index.getX(i);
    inverted.index.setX(i, inverted.index.getX(i + 1));
    inverted.index.setX(i + 1, a);
  }
  await assert.rejects(stl(inverted), /闭合/);
  const missingUv = vessel('pear', input);
  missingUv.deleteAttribute('uv');
  await assert.rejects(glb(new Mesh(missingUv, new MeshPhysicalMaterial())), /法线/);
  const incomplete = new Mesh(vessel('plum', input), [new MeshPhysicalMaterial()]);
  await assert.rejects(glb(incomplete), /两组/);
});

test('separation check catches a deliberately folded lip', () => {
  const geometry = vessel('bowl', input);
  const p = geometry.attributes.position;
  const crown = geometry.attributes.uv.array.findIndex((v, i) => i % 2 === 1 && v === 1) >> 1;
  for (let j = 0; j < cols; j++) p.copyAt(crown + cols + j, p, crown - cols + j);
  assert.throws(() => checkSection(geometry, designs[2]), /overlapping strips/);
});
