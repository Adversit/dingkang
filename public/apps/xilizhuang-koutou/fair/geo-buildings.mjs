import * as T from 'three';
import {buildingMaterials} from './geo-buildings-paint.mjs';

const palette = values => values.map(value => new T.Color(value));
const slate = palette([0x60737b, 0x596770, 0x6e767c, 0x495966, 0x7b8684, 0x696e70]);
const kiln = palette([0xbf6645, 0xa6563d, 0xb96143, 0xcf8155, 0xc47450]);
const masonry = palette([0xfdeccf, 0xe8d3b2, 0xfff1df, 0xf5d7ac, 0xe7b584, 0xebc39f]);
const terrace = palette([0xb5ada0, 0xa4aaa8, 0xc2ab90, 0xa7adb1, 0xb79983]);
const [water, road, unknown, chalk] = palette([0xbedbd7, 0xd6c7a4, 0xaca695, 0xdbe4e2]);

// Non-indexed faces give clean eaves and ridges. Each region shares one batch per material.
class Batch {
  positions = [];
  colors = [];
  uv = [];

  vertex(p, y, color, u, v, shade = 1) {
    this.positions.push(p.x, y, p.z);
    this.colors.push(Math.round(255 * color.r * shade), Math.round(255 * color.g * shade),
      Math.round(255 * color.b * shade));
    this.uv.push(u, v);
  }

  mesh(name, material, solid) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new T.Uint8BufferAttribute(this.colors, 3, true));
    if (material.map) geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = solid;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
}

function side(a, b, c) {
  return (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
}

function interpolate(a, b, t) {
  return {x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t};
}

function triangles(ring) {
  // Triangulate in the precision sent to the GPU: nearly collinear corners can flip at kilometre offsets.
  const path = ring.map(p => new T.Vector2(Math.fround(p.x), Math.fround(p.z)));
  const result = [];
  for (const [a, b, c] of T.ShapeUtils.triangulateShape(path, [])) {
    const winding = T.ShapeUtils.area([path[a], path[b], path[c]]);
    if (winding) result.push(winding < 0 ? [ring[a], ring[b], ring[c]] : [ring[a], ring[c], ring[b]]);
  }
  return result;
}

// Place the ridge along an actual long eave. Split only convex quadrilaterals.
// Concave courtyards retain their precise notches and a triangulated level top.
function roofFrame(ring, height, seed) {
  let edge = 0, span = 0, convex = true, frontage = 0, south = -Infinity;
  let area = 0, narrow = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (side(a, b, ring[(i + 2) % ring.length]) <= 0) convex = false;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    let lo = 0, hi = 0;
    for (const p of ring) {
      const d = side(a, b, p) / length;
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    narrow = Math.min(narrow, hi - lo);
    area += a.x * b.z - a.z * b.x;
    if (a.x - b.x > south) { south = a.x - b.x; frontage = i; }
    if (length > span) { edge = i; span = length; }
  }
  const footprint = area / 2;
  if (narrow < 1.5 || (footprint < 8 && height > narrow * 3.5)
    || (footprint <= 40 && height > narrow * 5)) return null;
  ring[frontage].entrance = true;
  const a = ring[edge], b = ring[(edge + 1) % ring.length];
  const ux = (b.x - a.x) / span, uz = (b.z - a.z) / span;
  let depth = 0;
  for (const p of ring) {
    p.u = (p.x - a.x) * ux + (p.z - a.z) * uz;
    p.v = (p.z - a.z) * ux - (p.x - a.x) * uz;
    depth = Math.max(p.v, depth);
  }
  const gable = ring.length === 4 && convex && height <= 11 && depth >= 3.2 && depth <= 18
    && span >= 5 && seed % 11 !== 0;
  const rise = gable ? Math.min(depth * .19, height * .29, 2.15) : 0;
  for (const p of ring) {
    p.flatV = p.v / depth;
    p.v = gable ? 2 * p.v / depth - 1 : 0;
  }
  if (!gable) return {outline: ring, rise};
  const outline = [];
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    outline.push(p);
    if (p.v * q.v >= 0) continue;
    const t = p.v / (p.v - q.v);
    outline.push({...interpolate(p, q, t), u: p.u + (q.u - p.u) * t, v: 0});
  }
  return {outline, rise};
}

// XKT1 rows use a 30 m grid with southwest-to-northeast diagonals.
// Split each flat low surface at the terrain breaks to keep it tangent to the hill.
const terrainStep = 30, relief = 1.65;
const axes = [p => p.x, p => p.z, p => p.x + p.z];
function fitTriangle(tri, terrain, lift, emit) {
  function draw(points) {
    for (const axis of axes) {
      const coordinates = points.map(axis);
      const cut = terrainStep * (1 + Math.floor((Math.min(...coordinates) + .0005) / terrainStep));
      if (cut >= Math.max(...coordinates) - .0005) continue;
      const left = [], right = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        const da = axis(a) - cut, db = axis(b) - cut;
        if (da <= .0005) left.push(a);
        if (da >= -.0005) right.push(a);
        if (Math.min(da, db) < -.0005 && Math.max(da, db) > .0005) {
          const t = da / (da - db);
          const m = interpolate(a, b, t);
          m.u = a.u + (b.u - a.u) * t;
          m.flatV = a.flatV + (b.flatV - a.flatV) * t;
          left.push(m);
          right.push(m);
        }
      }
      draw(left);
      draw(right);
      return;
    }
    const face = points.map(p => ({
      x: Math.fround(p.x), z: Math.fround(p.z), top: terrain(p) + lift, u: p.u, flatV: p.flatV,
    }));
    for (let i = 2; i < face.length; i++) {
      const a = face[0], b = face[i - 1], c = face[i];
      if (side(a, b, c) < 0) {
        emit(a);
        emit(b);
        emit(c);
      }
    }
  }
  draw(tri);
}

function paintRoof(batch, outline, rise, color, followTerrain) {
  const facets = rise ? [outline.filter(p => p.v <= 0), outline.filter(p => p.v >= 0)] : [outline];
  const add = p => {
    const v = rise ? .498 - .49 * Math.abs(p.v) : .513 + .473 * p.flatV;
    batch.vertex(p, p.top, color, p.u / 5, v);
  };
  for (const facet of facets) {
    for (const tri of triangles(facet)) {
      if (followTerrain) fitTriangle(tri, followTerrain, relief, add);
      else tri.forEach(add);
    }
  }
}

function wallStops(a, b, length) {
  const cuts = [];
  for (const axis of axes) {
    const x = axis(a), y = axis(b), min = Math.min(x, y), max = Math.max(x, y);
    for (let s = (Math.floor(min / terrainStep) + 1) * terrainStep; s < max; s += terrainStep) {
      const t = (s - x) / (y - x);
      if (Math.min(t, 1 - t) * length > .001) cuts.push(t);
    }
  }
  cuts.sort((a, b) => a - b);
  const stops = cuts.filter((v, i) => !i || (v - cuts[i - 1]) * length > .001);
  stops.push(1);
  return stops;
}

function walls(batch, ring, height, rise, schematic, seed, terrain, drape) {
  const color = schematic ? chalk : masonry[(seed >>> 18) % masonry.length];
  const courses = Math.max(1, Math.round((height - rise) / 3.75));
  const plaster = p => batch.vertex(p, p.eave, color, .006, .72);
  const peak = p => batch.vertex(p, p.top, color, .006, .72, .91);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const bays = !schematic && length >= 2.7 ? Math.max(1, Math.round(length / 4.25)) : 0;
    const door = a.entrance && bays > 0;
    const u0 = door ? (1 - Math.floor((bays - 1) / 2)) / 4 : bays ? ((seed + i) % 4) / 4 : .005;
    let p = a, previous = 0;
    for (const t of wallStops(a, b, length)) {
      const q = t === 1 ? b : interpolate(a, b, t);
      if (t !== 1) {
        q.floor = terrain(q) - .32;
        q.eave = drape ? q.floor + .32 + height : a.eave + (b.eave - a.eave) * t;
      }
      const width = bays ? bays / 4 : .024;
      const u = u0 + width * previous, v = u0 + width * t;
      for (let floor = 0; floor < courses; floor += 3) {
        const upper = Math.min(courses, floor + 3);
        const from = floor === 0 && door ? 0 : .25, to = from + (upper - floor) / 4;
        const y = (point, level) => point.floor + (point.eave - point.floor) * level / courses;
        const shade = floor ? 1 : .79;
        batch.vertex(p, y(p, floor), color, u, from + .001, shade);
        batch.vertex(p, y(p, upper), color, u, to - .001);
        batch.vertex(q, y(q, upper), color, v, to - .001);
        batch.vertex(p, y(p, floor), color, u, from + .001, shade);
        batch.vertex(q, y(q, upper), color, v, to - .001);
        batch.vertex(q, y(q, floor), color, v, from + .001, shade);
      }
      p = q;
      previous = t;
    }
    if (a.top - a.eave > .001) { plaster(a); peak(a); peak(b); }
    if (b.top - b.eave > .001) { plaster(a); peak(b); plaster(b); }
  }
}

function lowPatch(batch, ring, terrain, color) {
  for (const p of ring) p.u = p.flatV = 0;
  const add = p => batch.vertex(p, p.top, color, 0, 0);
  for (const tri of triangles(ring)) fitTriangle(tri, terrain, .08, add);
}

// The diorama and the Earth overlay use the same review rules. The neutral
// relief is only a visual aid for the diorama, never an observed height.
export function buildingProfile(f) {
  const ring = f.points.map(([x, z]) => ({x, z}));
  const value = f.heightM ?? f.estimatedHeightM;
  const schematic = value == null && f.source === 'supplement';
  const height = schematic ? relief : value;
  if (f.waterOverlap) return {ring, review: 'water'};
  if (f.roadOverlap) return {ring, review: 'road'};
  if (!(height > 0)) return {ring, review: 'missing'};
  const mixed = Math.imul(f.id ^ (f.part ?? 1), 0x9e3779b1);
  const seed = (mixed ^ (mixed >>> 16)) >>> 0;
  const frame = roofFrame(ring, height, seed);
  if (!frame) return {ring, review: 'thin'};
  return {ring, frame, height, seed, schematic};
}

export function createBuildings(buildings, groundAt, tileSize = 2200) {
  const group = new T.Group();
  group.name = 'Settlement outlines';
  const stats = {gabled: 0, flat: 0, low: 0};
  group.userData.buildings = stats;
  const review = {water: 0, road: 0, thin: 0, missing: 0, schematic: 0};
  group.userData.review = review;
  if (!buildings.length) return group;
  function terrain(p) {
    const y = groundAt(p.x, p.z);
    if (!Number.isFinite(y)) throw new RangeError('Building terrain must return a finite height in metres');
    return y;
  }

  const regions = new Map();
  const pads = new Batch();
  for (const f of buildings) {
    const {ring, frame, height, seed, schematic, review: reason} = buildingProfile(f);
    if (reason) {
      lowPatch(pads, ring, terrain, reason === 'water' ? water : reason === 'road' ? road : unknown);
      review[reason]++;
      stats.low++;
      continue;
    }
    if (schematic) review.schematic++;
    const cx = ring.reduce((n, p) => n + p.x, 0) / ring.length;
    const cz = ring.reduce((n, p) => n + p.z, 0) / ring.length;
    const tile = Math.round(cx / tileSize) + ',' + Math.round(cz / tileSize);
    if (!regions.has(tile)) regions.set(tile, {wall: new Batch(), roof: new Batch()});
    const batch = regions.get(tile);
    const {outline, rise} = frame;
    const ground = terrain({x: cx, z: cz});
    for (const p of outline) p.floor = terrain(p) - .32;
    const slope = outline.some(p => Math.abs(p.floor + .32 - ground) > height * .36);
    for (const p of outline) {
      const reference = slope ? p.floor + .32 : ground;
      p.eave = reference + height - rise;
      p.top = p.eave + rise * (1 - Math.abs(p.v));
    }
    const finish = rise ? (seed % 5 < 2 ? kiln : slate) : terrace;
    const roof = schematic ? chalk : finish[(seed >>> 9) % finish.length];
    const drape = schematic && !rise && slope;
    paintRoof(batch.roof, outline, rise, roof, drape ? terrain : null);
    walls(batch.wall, outline, height, rise, schematic, seed, terrain, drape);
    if (rise) stats.gabled++;
    else stats.flat++;
  }

  const materials = buildingMaterials();
  for (const [key, {wall, roof}] of regions) {
    group.add(wall.mesh('Walls ' + key, materials.wall, true), roof.mesh('Roofs ' + key, materials.roof, true));
  }
  if (stats.low) group.add(pads.mesh('Review surfaces', materials.surface, false));
  return group;
}
