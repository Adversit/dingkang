import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { STOPS } from '../public/apps/xilizhuang-koutou/world.mjs';

const game = new URL('../public/apps/xilizhuang-koutou/', import.meta.url);
const data = JSON.parse(readFileSync(new URL('data/roads.json', game), 'utf8'));
const output = process.argv[2] || new URL('../specs/006-xilizhuang-koutou/field-review.tmj', import.meta.url);
const nodes = new Map(data.nodes.map(([id, x, y]) => [id, [x, y]]));
const allPoints = [...nodes.values(), ...data.reservoir.rings.flat(), ...data.buildings.flatMap(([, p]) => p)];
const offsetX = 32 - Math.floor(Math.min(...allPoints.map(([x]) => x)));
const offsetY = 32 - Math.floor(Math.min(...allPoints.map(([, y]) => y)));
const metres = (n) => Math.round(n * 10) / 10;
const props = (entries) => Object.entries(entries).map(([name, value]) => ({
  name, type: Number.isInteger(value) ? 'int' : 'string', value,
}));
let nextId = 1;
function object(name, kind, points, metadata) {
  const [x, y] = points[0];
  const shape = kind === 'point' ? true : points.map(([px, py]) => ({ x: metres(px - x), y: metres(py - y) }));
  return { id: nextId++, name, x: metres(x + offsetX), y: metres(y + offsetY),
    [kind]: shape, properties: props(metadata) };
}
const layers = [];
function layer(name, color, objects, locked = true) {
  layers.push({ id: layers.length + 1, type: 'objectgroup', name, color, locked,
    opacity: 1, visible: true, draworder: 'index', x: 0, y: 0, objects });
}
function ring(points) {
  const [x,y] = points[0], [endX,endY] = points.at(-1);
  return x === endX && y === endY ? points.slice(0,-1) : points;
}
const osm = (type, id) => 'https://www.openstreetmap.org/' + type + '/' + id;

layer('公开水域', '#5689a0', data.reservoir.rings.map((points, i) =>
  object('口头水库 · 外环 ' + (i + 1), 'polygon', ring(points), {
    osm_relation_id: String(data.reservoir.osmRelation), source: osm('relation',data.reservoir.osmRelation),
  })));
layer('公开建筑轮廓', '#916845', data.buildings.map(([id, points]) =>
  object('建筑 ' + id, 'polygon', ring(points), { osm_way_id: String(id), source: osm('way', id) })));

// roads.json stores undirected segments. Join within a single OSM way only,
// splitting at junctions and discontinuities so no artificial segment is drawn.
function chains(edges) {
  const adjacent = new Map();
  for (const edge of edges) {
    for (const id of edge.slice(0, 2)) {
      if (!adjacent.has(id)) adjacent.set(id, []);
      adjacent.get(id).push(edge);
    }
  }
  const seen = new Set(), parts = [];
  function trace(start, first) {
    if (seen.has(first)) return;
    const ids = [start];
    let edge = first;
    while (edge) {
      seen.add(edge);
      const next = edge[0] === ids.at(-1) ? edge[1] : edge[0];
      ids.push(next);
      const neighbors = adjacent.get(next);
      edge = neighbors.length === 2 ? neighbors.find((e) => !seen.has(e)) : null;
    }
    parts.push(ids);
  }
  for (const [id, links] of adjacent) {
    if (links.length !== 2) for (const edge of links) trace(id, edge);
  }
  for (const edge of edges) trace(edge[0], edge);
  return parts;
}
const segmentsByWay = new Map(data.ways.map(([id]) => [id, []]));
const edgeWays = new Map();
const edgeKey = (a, b) => [Math.min(a,b),Math.max(a,b)].join('/');
for (const edge of data.edges) {
  const [a,b,way] = edge;
  segmentsByWay.get(way).push(edge);
  if (!edgeWays.has(edgeKey(a,b))) edgeWays.set(edgeKey(a,b),way);
}
const roadObjects = [];
for (const [id, highway] of data.ways) {
  for (const path of chains(segmentsByWay.get(id))) {
    roadObjects.push(object('道路 ' + id, 'polyline', path.map((n) => nodes.get(n)), {
      osm_way_id: String(id), osm_node_ids: path.join(','), highway,
      source: osm('way', id), verification: '公开路网候选，实地通行待核',
    }));
  }
}
layer('候选公共路网', '#616957', roadObjects);
const routeWays = new Set(data.route.slice(1).map((n, i) => edgeWays.get(edgeKey(data.route[i], n))));
layer('村镇候选主线', '#a93a19', [object('西李庄到口头镇', 'polyline', data.route.map((n) => nodes.get(n)), {
  osm_way_ids: [...routeWays].join(','), osm_node_ids: data.route.join(','),
  route_metres: data.routeMetres, source: 'roads.json · route', verification: '图上候选，实地通行待核',
})]);
layer('公开地名点', '#2d6275', Object.entries(data.places).map(([id, place]) =>
  object(id === 'village' ? '西李庄村' : '口头镇', 'point', [place.xy], {
    osm_node_id: String(place.osm), geonames_id: String(place.geonames),
    source: osm('node',place.osm), geonames_source: 'https://www.geonames.org/' + place.geonames + '/',
  })));
layer('三处原创委托', '#b89523', STOPS.map((stop) =>
  object(stop.title, 'point', [nodes.get(stop.node)], {
    quest_id: stop.id, anchor_osm_node_id: String(stop.node), anchor_source: osm('node',stop.node),
    source: 'world.mjs · STOPS', verification: '原创游戏剧情，位置为游戏锚点',
  })));
layer('现场补记', '#884899', [], false);

const map = {
  type: 'map', version: '1.10', orientation: 'orthogonal', renderorder: 'right-down',
  width: Math.ceil((Math.max(...allPoints.map(([x]) => x)) + offsetX + 32) / 32),
  height: Math.ceil((Math.max(...allPoints.map(([,y]) => y)) + offsetY + 32) / 32),
  tilewidth: 32, tileheight: 32, infinite: false, backgroundcolor: '#f5edd9',
  nextlayerid: layers.length + 1, nextobjectid: nextId, layers, tilesets: [],
  properties: props({ source_version: data.version, source: 'public/apps/xilizhuang-koutou/data/roads.json',
    snapshot: data.source, attribution: data.credit, license: data.license,
    geonames_attribution: 'GeoNames · CC BY 4.0', geonames_license: 'https://creativecommons.org/licenses/by/4.0/',
    offset_x_metres: offsetX, offset_y_metres: offsetY, metres_per_pixel: 1,
    origin_lon_lat: data.origin.join(','), axes: '北朝上，向东 x 增加，向南 y 增加',
  }),
};
if (existsSync(output)) {
  const previous = JSON.parse(readFileSync(output, 'utf8'));
  if (previous.layers.some((l) => !l.locked && l.objects?.length))
    throw Error('目标地图含现场标注。请指定新的输出路径以保留标注。');
}
writeFileSync(output, JSON.stringify(map) + '\n', 'utf8');
console.log(layers.map(({ name, objects }) => name + ' ' + objects.length).join('，'));
