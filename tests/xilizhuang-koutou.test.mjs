import test from 'node:test';
import { forkView } from '../public/apps/xilizhuang-koutou/scene.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createWorld,
  newJourney,
  restore,
  serialize,
  atNode,
  walk,
  guidePath,
  forkLeg,
  followPath,
  nearbyStop,
  recordStop,
  regionAt,
  direction,
  pathLength,
  STOPS,
  detourKey,
  takeDetour,
} from '../public/apps/xilizhuang-koutou/world.mjs';

const raw = JSON.parse(
  readFileSync(new URL('../public/apps/xilizhuang-koutou/data/roads.json', import.meta.url), 'utf8'),
);
const world = createWorld(raw);

test('the editable Tiled review reconstructs every source edge, footprint, water ring, stop and route coordinate', () => {
  const map = JSON.parse(readFileSync(new URL('../specs/006-xilizhuang-koutou/field-review.tmj', import.meta.url), 'utf8'));
  const properties = (object) => Object.fromEntries(object.properties.map(({ name, value }) => [name, value]));
  const { offset_x_metres, offset_y_metres } = properties(map);
  const point = (x, y) => [Math.round((x - offset_x_metres) * 10) / 10, Math.round((y - offset_y_metres) * 10) / 10];
  const coordinates = (o) => (o.polygon || o.polyline || [{x:0,y:0}]).map((p) => point(o.x + p.x, o.y + p.y));
  const objects = (name) => map.layers.find((l) => l.name === name).objects;
  const edgeKey = (way, first, last) => [way, Math.min(first,last), Math.max(first,last)].join('/');
  const nodes = new Map(raw.nodes.map(([id,x,y]) => [id,[x,y]]));
  const unpackRing = (ring) => ring.at(-1).every((n, i) => n === ring[0][i]) ? ring.slice(0,-1) : ring;
  assert.equal(map.type, 'map');
  assert.equal(map.layers.length, 7);
  assert.deepEqual(map.tilesets, []);
  assert.equal(map.layers.at(-1).locked, false);
  assert.deepEqual(map.layers.at(-1).objects, []);
  const roads = [];
  for (const o of objects('候选公共路网')) {
    const p = properties(o), ids = p.osm_node_ids.split(',').map(Number);
    assert.deepEqual(coordinates(o), ids.map((id) => nodes.get(id)));
    assert.equal(p.source, 'https://www.openstreetmap.org/way/' + p.osm_way_id);
    for (let i = 1; i < ids.length; i++) roads.push(edgeKey(p.osm_way_id, ids[i-1], ids[i]));
  }
  assert.deepEqual(roads.sort(), raw.edges.map(([a,b,way]) => edgeKey(way,a,b)).sort());
  const [route] = objects('村镇候选主线');
  assert.deepEqual(coordinates(route), raw.route.map((id) => nodes.get(id)));
  assert.equal(properties(route).route_metres, raw.routeMetres);
  assert.equal(new Set(properties(route).osm_way_ids.split(',')).size, 9);
  assert.deepEqual(objects('公开建筑轮廓').map((o) => [Number(properties(o).osm_way_id),coordinates(o)]),
    raw.buildings.map(([id, ring]) => [id,unpackRing(ring)]));
  assert.deepEqual(objects('公开水域').map((o) => coordinates(o)), raw.reservoir.rings.map(unpackRing));
  assert.equal(properties(objects('公开水域')[0]).osm_relation_id, String(raw.reservoir.osmRelation));
  assert.deepEqual(objects('三处原创委托').map((o) => [properties(o).quest_id,...coordinates(o)]),
    STOPS.map((stop) => [stop.id,nodes.get(stop.node)]));
  assert.deepEqual(objects('公开地名点').map((o) => [properties(o).osm_node_id,properties(o).geonames_id,...coordinates(o)]),
    Object.values(raw.places).map((place) => [String(place.osm),String(place.geonames),place.xy]));
});

test('on foot the compass shows the place point, not the last road node, north up with equal scale', () => {
  const fork = world.nodes.get(STOPS.find(stop => stop.id === 'road').node);
  const [east, south] = raw.places.town.xy;
  const leg = forkLeg(world);
  assert.equal(leg.nodes.length, 67);
  assert.equal(leg.nodes[0], fork);
  assert.equal(leg.nodes.at(-1).id, STOPS.at(-1).node);
  assert.equal(Math.round(leg.direct), 1660);
  assert.equal(Math.round(leg.along), 2662);
  assert.equal(direction(east - fork.x, south - fork.y), 'NE');
  assert.deepEqual([east - fork.x, Math.round((south - fork.y) * 10) / 10], [1458.1, -792.9]);
  for (const [width, height] of [[236, 148], [316, 205], [474, 124], [504, 216]]) {
    const { project, start, town } = forkView(world, width, height);
    assert.deepEqual(project(fork), start);
    assert.deepEqual(project({ x: east, y: south }), town);
    assert.notDeepEqual(town, project(world.route.at(-1)));
    assert.ok(town[0] > start[0] && town[1] < start[1]);
    for (const node of leg.nodes) {
      const [x, y] = project(node);
      assert.ok(x > 5 && x < width - 5 && y > 5 && y < height - 25);
    }
    const scaleX = (town[0] - start[0]) / (east - fork.x);
    const scaleY = (town[1] - start[1]) / (south - fork.y);
    assert.ok(Math.abs(scaleX - scaleY) < 1e-10);
    for (const [x, y] of [start, town]) {
      assert.ok(x >= 23 && x <= width - 23 && y >= 20 && y <= height - 20);
    }
  }
});

test('a direct diorama return consumes only the current visitor or temporary account journey', () => {
  class TabStorage {
    getItem(key) { return this[key] ?? null; }
    removeItem(key) { delete this[key]; }
  }
  const returned = (owner, nextOwner, fromDiorama) => {
    const store = new TabStorage();
    store[detourKey(owner)] = 'one temporary journey';
    store.unrelated = 'leave alone';
    const first = takeDetour(store, nextOwner, fromDiorama);
    assert.equal(takeDetour(store, owner, true), null);
    assert.deepEqual(Object.keys(store), ['unrelated']);
    return first;
  };
  assert.equal(returned(null, null, true), 'one temporary journey');
  assert.equal(returned('same', 'same', true), 'one temporary journey');
  assert.equal(returned('one', 'two', true), null);
  assert.equal(returned('one', null, true), null);
  assert.equal(returned(null, 'new', true), null);
  assert.equal(returned('same', 'same', false), null);
});

test('each modal and story command has one DOM destination so a second backdrop cannot cover its choices', () => {
  const html = readFileSync(new URL('../public/apps/xilizhuang-koutou/index.html', import.meta.url), 'utf8');
  const panels = [...html.matchAll(/data-panel="([^"\s]+)"/g)].map(match => match[1]);
  assert.deepEqual(panels.sort(), ['album', 'map', 'pause', 'story']);
  for (const target of ['story-art', 'story-plate', 'story-text', 'story-title', 'choices', 'story-action']) {
    assert.equal(html.split(`data-game="${target}"`).length - 1, 1, target);
  }
});

test('the playable graph reproduces the audited 5.32 km candidate and all six village-area ways', () => {
  assert.equal(raw.pbfMd5, '9631928ef6b22693dbb5baaa88f0ff57');
  assert.equal(raw.routeMetres, 5322);
  assert.equal(raw.reservoir.osmRelation, 3009608);
  assert.ok(raw.reservoir.rings.some((r) => r.length > 100));
  assert.equal(raw.nearVillageWays.length, 6);
  assert.ok(raw.nearVillageWays.every((id) => raw.ways.some(([way]) => id === way)));
  const walked = [],
    seen = new Set([world.route[0].id]),
    stack = [world.route[0]];
  while (stack.length) {
    const now = stack.pop();
    for (const e of now.links) {
      const next = e.a === now ? e.b : e.a;
      if (!seen.has(next.id)) {
        seen.add(next.id);
        stack.push(next);
      }
    }
  }
  assert.equal(seen.size, world.nodes.size);
  const routeLength = world.route.slice(1).reduce((total, n, i) => {
    const edge = world.route[i].links.find((e) => e.a === n || e.b === n);
    assert.ok(edge);
    if (edge.way !== walked.at(-1)) walked.push(edge.way);
    return total + edge.length;
  }, 0);
  assert.ok(Math.abs(routeLength - 5322) < 2);
  assert.deepEqual(
    walked,
    [674594920, 674737677, 674034615, 674034616, 674034617, 674534540, 674594922, 674594921, 674594923],
  );
});

test('a new walker must travel, solve the three commissions in order, and can return without losing the album', () => {
  const state = newJourney(world);
  assert.equal(nearbyStop(world, state.position), undefined);
  assert.equal(recordStop(state, 'market', 'pear').ok, false);
  for (const stop of STOPS) {
    const path = guidePath(world, state.position, stop.node);
    assert.ok(path.length);
    const length = pathLength(state.position, path);
    let moved = 0;
    while (path.length) {
      const before = { ...state.position };
      moved += followPath(state, path, 2.5);
      assert.ok(Math.hypot(state.position.x - before.x, state.position.y - before.y) <= 2.501);
    }
    assert.ok(Math.abs(moved - length) < 0.01);
    assert.equal(nearbyStop(world, state.position).id, stop.id);
    assert.equal(regionAt(world, state.position), stop.region);
    if (stop.id === 'road') {
      assert.equal(recordStop(state, 'road', 'southwest').ok, false);
      assert.equal(state.pages.length, 1);
    }
    assert.equal(recordStop(state, stop.id, stop.choices[0][0]).ok, true);
    assert.equal(recordStop(state, stop.id, stop.choices[0][0]).ok, false);
  }
  const path = guidePath(world, state.position, world.route[0].id);
  assert.ok(Math.abs(pathLength(state.position, path) - 5322) < 2);
  followPath(state, path, 10000);
  assert.equal(regionAt(world, state.position), 'village');
  assert.equal(state.pages.length, 3);
});

test('manual walking follows shared junctions and cannot jump onto a grade-separated crossing', () => {
  const sample = createWorld({
    nodes: [
      [1, -140, 0],
      [2, 0, 0],
      [3, 140, 0],
      [4, 0, 160],
      [5, 80, -140],
      [6, 80, 140],
    ],
    edges: [
      [1, 2, 10],
      [2, 3, 10],
      [2, 4, 11],
      [5, 6, 12],
    ],
    ways: [
      [10, 'residential'],
      [11, 'residential'],
      [12, 'residential'],
    ],
    route: [1, 2, 3],
  });
  let p = atNode(sample, 1);
  for (let i = 0; i < 140; i++) p = walk(sample, p, 1, 0);
  for (let i = 0; i < 100; i++) p = walk(sample, p, 0, 1);
  assert.equal(p.edge, 2);
  assert.equal(p.y, 100);
  p = { x: 80, y: 0, edge: 1 };
  for (let i = 0; i < 100; i++) p = walk(sample, p, 0, 1);
  assert.equal(p.edge, 1);
  assert.equal(p.y, sample.edges[1].radius);
  assert.deepEqual(
    [
      [0, -1],
      [1, -1],
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
    ].map(([x, y]) => direction(x, y)),
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
  );
});

test('the account payload preserves position, ordered album, direction and sound through a round trip', () => {
  const state = newJourney(world);
  const path = guidePath(world, state.position, STOPS[1].node);
  followPath(state, path, 200);
  recordStop(state, 'village', 'shade');
  state.sound = true;
  const copy = restore(world, serialize(world, state));
  assert.equal(copy.migrated, false);
  assert.ok(
    Math.hypot(copy.state.position.x - state.position.x, copy.state.position.y - state.position.y) < 0.01,
  );
  assert.equal(copy.state.position.edge, state.position.edge);
  assert.deepEqual(copy.state.pages, [{ id: 'village', choice: 'shade' }]);
  assert.equal(copy.state.sound, true);
  assert.equal(copy.state.facing, state.facing);
});

test('old map positions move to a safe node while unreadable saves and out-of-order pages fail visibly', () => {
  const state = newJourney(world);
  recordStop(state, 'village', 'light');
  const input = JSON.parse(serialize(world, state));
  input.map = 'earlier-survey';
  input.position.anchor = 999;
  input.position.x = world.route[20].x + 1;
  input.position.y = world.route[20].y;
  const resumed = restore(world, JSON.stringify(input));
  assert.equal(resumed.migrated, true);
  assert.deepEqual(resumed.state.pages, state.pages);
  assert.deepEqual(resumed.state.position, atNode(world, world.route[20].id));
  assert.throws(() => restore(world, '{'));
  assert.throws(
    () => restore(world, JSON.stringify({ ...input, pages: [{ id: 'road', choice: 'northeast' }] })),
    /纪念册/,
  );
});

test('a current-map save with a missing road or coordinates outside its corridor is reported as damaged', () => {
  const input = JSON.parse(serialize(world, newJourney(world)));
  const restorePosition = (position) => restore(world, JSON.stringify({ ...input, position }));
  const missingFrom = { ...input.position };
  delete missingFrom.from;
  assert.throws(() => restorePosition(missingFrom), /道路/);
  assert.throws(() => restorePosition({ ...input.position, to: -1 }), /道路/);
  assert.throws(() => restorePosition({ ...input.position, x: 1e9 }), /道路/);
  assert.throws(() => restore(world, JSON.stringify({ ...input, map: '' })), /存档/);
  assert.equal(restorePosition(input.position).migrated, false);
});
