import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import test from 'node:test';
import {createWorld} from '../public/apps/xilizhuang-koutou/world.mjs';
import {checkBuildings, decodeTerrain, journey} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';

const data = new URL('../public/apps/xilizhuang-koutou/data/', import.meta.url);
const load = name => JSON.parse(readFileSync(new URL(name, data), 'utf8'));
const roads = load('roads.json');
const world = createWorld(roads);
const raw = readFileSync(new URL('terrain.bin', data));
const buffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
const close = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' differs from ' + expected);

test('all 127 stops and intermediate stations follow the original connected OSM edges in local metres', () => {
  const {stops, length, locate} = journey(world);
  assert.equal(stops.length, 127);
  assert.equal(length, 5322.3597706290775);
  assert.equal(world.routeEdges.size, 126);
  let distance = 0;
  for (let i = 0; i < world.route.length; i++) {
    const a = world.route[i], b = world.route[i + 1];
    assert.deepEqual(stops[i], {x:a.x, z:a.y, m:distance});
    assert.equal(a.id, roads.route[i]);
    assert.ok(!('m' in a) && !('z' in a));
    if (!b) break;
    const edge = a.links.find(e => (e.a === b || e.b === b) && world.routeEdges.has(e.index));
    assert.ok(edge);
    for (const t of [0, 0.25, 0.5, 0.875]) {
      const metres = distance + edge.length * t;
      const p = locate(metres);
      assert.equal(p.m, metres);
      close(p.x, a.x * (1 - t) + b.x * t);
      close(p.z, a.y * (1 - t) + b.y * t);
      assert.equal(p.heading, Math.atan2(b.x - a.x, b.y - a.y));
    }
    distance += edge.length;
  }
  assert.equal(distance, length);
  assert.deepEqual(locate(-1), {x:20.4, z:21.9, m:0, heading:locate(0).heading});
  const prev = world.route.at(-2), last = world.route.at(-1);
  const end = {x:3873.8, z:-1190.1, m:length, heading:Math.atan2(last.x - prev.x, last.y - prev.y)};
  assert.deepEqual(locate(length), end);
  assert.deepEqual(locate(Number.MAX_VALUE), end);
  const halfway = locate(length / 2);
  close(halfway.x, 2432.688820905431);
  close(halfway.z, -453.6517097000315);
});

test('the heading follows the outgoing turn and invalid or disconnected routes fail explicitly', () => {
  const a = {x:1,y:3}, b = {x:4,y:3}, c = {x:4,y:8};
  const {locate} = journey({route:[a,b,c]});
  assert.deepEqual(locate(2), {x:3,z:3,m:2,heading:Math.PI / 2});
  assert.deepEqual(locate(3), {x:4,z:3,m:3,heading:0});
  for (const m of [NaN, Infinity, -Infinity, '1', null, undefined]) assert.throws(() => locate(m), /里程/);
  for (const route of [null, [], [a], [a, null], [a, {}], [a, {x:NaN,y:1}], [a, {x:0,y:Infinity}],
    [a,b,{...b}], [a,b,c,a], [{x:1e308,y:0},{x:-1e308,y:0}]]) {
    assert.throws(() => journey({route}), /路线|路段/);
  }
  assert.throws(() => journey({...world,route:[world.route[0],world.route.at(-1)]}), /相连/);
});

test('the decimetre grid is decoded in metres at every vertex and at the route landmarks', () => {
  const {elevation, groundAt} = decodeTerrain(buffer, roads.origin);
  assert.ok(elevation instanceof Uint16Array);
  assert.equal(elevation.length, 401 * 401);
  for (let i = 0; i < elevation.length; i++) {
    assert.equal(elevation[i], raw.readUInt16LE(24 + i * 2));
    assert.equal(groundAt(-3900 + i % 401 * 30, -8400 + Math.floor(i / 401) * 30), elevation[i] / 10);
  }
  assert.equal(groundAt(...roads.places.village.xy), 202.3);
  close(groundAt(...roads.places.town.xy), 181.39933333333337);
  assert.equal(groundAt(2370, -3600), 198);
  const path = journey(world);
  for (const [fraction, altitude] of [[0,199.878], [.25,190.78795492425598], [.5,184.11984633054152],
    [.75,176.1127571434994], [1,180.0293333333333]]) {
    const {x,z} = path.locate(path.length * fraction);
    close(groundAt(x,z), altitude);
  }
  assert.equal(groundAt(-4100,-9100), 331);
  assert.equal(groundAt(8200,3800), 199.3);
  for (const v of [NaN, Infinity, -Infinity, '2', null]) {
    assert.throws(() => groundAt(v,0), /坐标/);
    assert.throws(() => groundAt(0,v), /坐标/);
  }
});

test('a non-planar cell uses the rendered southwest-northeast diagonal, including shared edges', () => {
  const copy = buffer.slice(0);
  const view = new DataView(copy);
  for (const [i,dm] of [[0,100],[1,220],[401,360],[402,800]]) view.setUint16(24 + 2*i,dm,true);
  const {groundAt} = decodeTerrain(copy, roads.origin);
  const at = (u,v) => groundAt(-3900 + u * 30, -8400 + v * 30);
  close(at(.2,.3), 20.2);
  close(at(.75,.8), 57.4);
  close(at(.4,.6), 30.4);
  close(at(.5,.5), 29);
  close(at(-2,.5), 23);
  close(at(.5,-2), 16);
  close(at(1,.5), 51);
  close(at(.5,1), 58);
});

test('rejects wrong binary length, magic, origin, dimensions, resolution or height scale', () => {
  for (const input of [null, raw, buffer.slice(1), new ArrayBuffer(buffer.byteLength + 1)]) {
    assert.throws(() => decodeTerrain(input,roads.origin), /长度/);
  }
  for (const offset of [0, 3, 4, 6, 8, 10, 12, 14, 16, 20]) {
    const copy = buffer.slice(0);
    new Uint8Array(copy)[offset] ^= 1;
    assert.throws(() => decodeTerrain(copy,roads.origin), /地形/);
  }
  for (const origin of [[], [NaN,0], [0,0], null]) assert.throws(() => decodeTerrain(buffer,origin), /原点/);
});

const footprints = load('footprints.json');
const points = [[0,0],[6,0],[0,8]];
const supplement = {id:1, part:1, source:'supplement', points, heightM:null, estimatedHeightM:null};

test('primary and supplementary footprints keep the source arrays, unknown heights and flags', () => {
  assert.equal(checkBuildings(footprints,world), footprints.buildings);
  assert.equal(footprints.buildings.length, 2963);
  const buildings = [Object.freeze({...supplement,roadOverlap:true})];
  const layer = {...footprints, buildings};
  assert.equal(checkBuildings(layer,world), buildings);
  assert.equal(buildings[0].estimatedHeightM, null);
  const extra = new URL('footprints-extra.json',data);
  if (existsSync(extra)) {
    const actual = load('footprints-extra.json');
    assert.equal(checkBuildings(actual,world), actual.buildings);
    assert.ok(actual.buildings.every(f => f.source === 'supplement'));
  }
});

test('rejects misaligned layers, invalid rings, invented supplementary heights and bad numeric values', () => {
  assert.throws(() => checkBuildings(null,world), /建筑/);
  const reversed = {...footprints,osmBounds:[114.4,38.58,114.33,38.62]};
  assert.throws(() => checkBuildings(reversed,{data:reversed}), /建筑范围/);
  for (const override of [{origin:[0,0]}, {osmBounds:[]}, {osmBounds:[114.33,38.58,114.4,38.61]},
    {buildings:undefined}]) assert.throws(() => checkBuildings({...footprints,...override},world), /建筑/);
  const base = {points, heightM:null, estimatedHeightM:4.5};
  for (const feature of [null, {...supplement,estimatedHeightM:2}, {...base,heightM:'3'}, {...base,heightM:-1},
    {...base,estimatedHeightM:Infinity}, {...base,estimatedHeightM:0}, {...base,estimatedHeightM:NaN}]) {
    assert.throws(() => checkBuildings({...footprints,buildings:[feature]},world), /建筑/);
  }
  for (const ring of [null, [], [[0,0],[1,1]], [[0,0],[1,1],[2,2]], [...points,points[0]],
    [...points,[0,undefined]], [...points,[NaN,0]], [...points,[0,0,0]], [...points,[9000,0]], [...points,[1,5000]]]) {
    assert.throws(() => checkBuildings({...footprints,buildings:[{...base,points:ring}]},world), /建筑/);
  }
});
