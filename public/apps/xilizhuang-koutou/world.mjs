import {newExpedition, readExpedition} from './adventure/story.mjs';
import {newFair, readFair} from './fair/rules.mjs';

export const SAVE_KEY = 'xilizhuang-koutou.v1';
const detourPrefix = 'xilizhuang-koutou.diorama-return:';

export function detourKey(owner) {
  return detourPrefix + (owner ? 'account:' + encodeURIComponent(owner) : 'visitor');
}

export function takeDetour(storage, owner, fromDiorama) {
  const raw = fromDiorama ? storage.getItem(detourKey(owner)) : null;
  for (const key of Object.keys(storage)) {
    if (key.startsWith(detourPrefix)) storage.removeItem(key);
  }
  return raw;
}
export const REGION_NAMES = { village: '西李庄村', road: '进镇路上', town: '口头镇' };
export const STOPS = [
  {
    id: 'village',
    region: 'village',
    node: 6317591782,
    title: '村巷取景',
    action: '取一帧村巷',
    card: '村口晨光',
    art: 'village',
    source: '原创取景委托 · 西李庄村名据公开地名点',
    text: '把取景框对准巷口。屋檐下的暖光和树影，你想把哪一处留在第一页？',
    choices: [
      ['light', '收下屋檐的暖光'],
      ['shade', '收下路旁的树影'],
    ],
  },
  {
    id: 'road',
    region: 'road',
    node: 6317010524,
    title: '辨认进镇方向',
    action: '辨认路标',
    card: '岔路手记',
    art: 'road',
    source: 'OSM 候选路网 · 路标与认路委托为原创',
    text: '地图上方是北。从岔路看，口头镇的地名点在哪个方向？',
    choices: [
      ['northeast', '东北方向'],
      ['southwest', '西南方向'],
    ],
  },
  {
    id: 'market',
    region: 'town',
    node: 6317591834,
    title: '赶一场口头集',
    action: '接过集市纸包',
    card: '赶集印记',
    art: 'market',
    source: '公开资料记录口头集市 · 摊主、货品与纸包为原创',
    text: '摊主摊开一方纸，等你挑一样。收下纸包，她会在你的纪念册上压一枚赶集章。',
    choices: [
      ['jujube', '一把红枣'],
      ['pear', '一个青梨'],
      ['book', '一本小手账'],
    ],
  },
];

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Fictional keepsakes along the public road. The six pitches also make up
// the last phrase played on returning home.
export const KEEPSAKES = [
  { id: 'kite', node: 6319038526, name: '纸鸢', color: '#ae4d32', pitch: 69, note: '棉线绕过枝头，有人替它打了个活结。' },
  { id: 'wheat', node: 6319038513, name: '麦穗', color: '#9b6417', pitch: 74, note: '麦芒扎得手心发痒，风把田埂梳成了波浪。' },
  { id: 'bell', node: 6317010539, name: '铜铃', color: '#207169', pitch: 76, note: '叮当一响，车辙里跳出两只麻雀。' },
  { id: 'leaf', node: 6317010510, name: '银杏', color: '#9d631d', pitch: 78, note: '叶脉朝四周散开，像一把小扇子。' },
  { id: 'plum', node: 6312235414, name: '梅花', color: '#a44355', pitch: 81, note: '一朵小红梅夹在来信里，纸页有了香味。' },
  { id: 'wheel', node: 6317591818, name: '风车', color: '#326793', pitch: 86, note: '街上挤满了人，蓝色的风车却转得飞快。' },
];
export function nearbyKeepsake(world, state) {
  return KEEPSAKES.find(item => !state.keepsakes.includes(item.id) &&
    distance(state.position, world.nodes.get(item.node)) <= 100);
}
export function collectKeepsake(world, state) {
  const item = nearbyKeepsake(world, state);
  if (item) state.keepsakes.push(item.id);
  return item;
}
function foot(point, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    length2 = dx * dx + dy * dy;
  const t = length2 ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length2)) : 0;
  return { x: a.x + dx * t, y: a.y + dy * t };
}
export function createWorld(data) {
  const nodes = new Map(data.nodes.map(([id, x, y]) => [id, { id, x, y, links: [] }]));
  const types = new Map(data.ways);
  const edges = data.edges.map(([from, to, way], index) => {
    const a = nodes.get(from),
      b = nodes.get(to),
      kind = types.get(way);
    const radius = ['primary', 'secondary', 'tertiary'].includes(kind)
      ? 23
      : kind === 'track' || kind === 'footway'
        ? 14
        : 19;
    const edge = { index, a, b, way, radius, length: distance(a, b) };
    a.links.push(edge);
    b.links.push(edge);
    return edge;
  });
  const route = data.route.map((id) => nodes.get(id));
  const routeEdges = new Set(
    route.slice(1).map((node, i) => route[i].links.find((e) => e.a === node || e.b === node).index),
  );
  const bounds = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  for (const p of nodes.values()) {
    bounds.left = Math.min(bounds.left, p.x);
    bounds.right = Math.max(bounds.right, p.x);
    bounds.top = Math.min(bounds.top, p.y);
    bounds.bottom = Math.max(bounds.bottom, p.y);
  }
  return { nodes, edges, route, routeEdges, bounds, data };
}

export function atNode(world, id) {
  const node = world.nodes.get(id);
  return { x: node.x, y: node.y, edge: node.links[0].index };
}
export function regionAt(world, p) {
  if (distance(p, world.route[0]) < 620) return 'village';
  if (distance(p, world.route.at(-1)) < 680) return 'town';
  return 'road';
}
export function newJourney(world) {
  return { position: atNode(world, world.route[0].id), facing: 'E', pages: [], keepsakes: [], sound: false, fair: newFair(), expedition: newExpedition() };
}
export function nearbyStop(world, position) {
  return STOPS.find((stop) => distance(position, world.nodes.get(stop.node)) <= 45);
}
export function recordStop(state, id, choice) {
  const index = STOPS.findIndex((s) => s.id === id),
    stop = STOPS[index];
  if (!stop || index !== state.pages.length || !stop.choices.some((c) => c[0] === choice))
    return { ok: false, message: '请按顺序完成当前委托。' };
  if (id === 'road' && choice !== 'northeast')
    return { ok: false, message: '地图上北下南。镇名点在你右上方，再辨认一次。' };
  state.pages.push({ id, choice });
  return { ok: true, message: `已收录「${stop.card}」` };
}
export function direction(dx, dy) {
  return ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][
    (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8
  ];
}

// Limit free motion to connected road strips. Roads crossing at different heights
// can overlap visually but movement transfers only at an actual shared OSM node.
export function walk(world, position, dx, dy) {
  const current = world.edges[position.edge],
    reach = Math.hypot(dx, dy),
    wanted = { x: position.x + dx, y: position.y + dy };
  const candidates = new Set([current]);
  for (const end of [current.a, current.b])
    if (distance(position, end) <= current.radius + reach + 1)
      for (const edge of end.links) candidates.add(edge);
  let best = current,
    bestFoot = foot(wanted, current.a, current.b),
    bestDistance = distance(wanted, bestFoot);
  for (const edge of candidates) {
    const projection = foot(wanted, edge.a, edge.b),
      gap = distance(wanted, projection);
    if (gap < bestDistance - 0.001) {
      best = edge;
      bestFoot = projection;
      bestDistance = gap;
    }
  }
  if (bestDistance <= best.radius) return { ...wanted, edge: best.index };
  const scale = best.radius / bestDistance;
  return {
    x: bestFoot.x + (wanted.x - bestFoot.x) * scale,
    y: bestFoot.y + (wanted.y - bestFoot.y) * scale,
    edge: best.index,
  };
}

export function guidePath(world, position, targetId) {
  const edge = world.edges[position.edge],
    target = world.nodes.get(targetId);
  if (!target) return [];
  const start = foot(position, edge.a, edge.b),
    parents = new Map(),
    costs = new Map(),
    open = new Set();
  for (const node of [edge.a, edge.b]) {
    costs.set(node.id, distance(start, node));
    open.add(node.id);
  }
  while (open.size) {
    let current;
    for (const id of open) if (current === undefined || costs.get(id) < costs.get(current)) current = id;
    if (current === target.id) {
      const steps = [];
      while (parents.has(current)) {
        const hop = parents.get(current),
          p = world.nodes.get(current);
        steps.push({ x: p.x, y: p.y, edge: hop.edge });
        current = hop.from;
      }
      const first = world.nodes.get(current);
      steps.push({ x: first.x, y: first.y, edge: edge.index }, { ...start, edge: edge.index });
      return steps.reverse();
    }
    open.delete(current);
    for (const link of world.nodes.get(current).links) {
      const next = link.a.id === current ? link.b : link.a,
        cost = costs.get(current) + link.length;
      if (cost >= (costs.get(next.id) ?? Infinity)) continue;
      costs.set(next.id, cost);
      parents.set(next.id, { from: current, edge: link.index });
      open.add(next.id);
    }
  }
  return [];
}
export function followPath(state, path, budget) {
  let moved = 0;
  while (path.length && budget > 0) {
    const next = path[0],
      p = state.position,
      dx = next.x - p.x,
      dy = next.y - p.y,
      leg = Math.hypot(dx, dy);
    if (leg < 0.001) {
      state.position = { ...path.shift() };
      continue;
    }
    state.facing = direction(dx, dy);
    const step = Math.min(budget, leg);
    state.position = { x: p.x + (dx * step) / leg, y: p.y + (dy * step) / leg, edge: next.edge };
    moved += step;
    budget -= step;
    if (step === leg) path.shift();
  }
  return moved;
}
// The direction question uses a place point. Walking ends at the market's road node.
export function forkLeg(world) {
  const fork = world.nodes.get(STOPS.find(stop => stop.id === 'road').node);
  const nodes = world.route.slice(world.route.indexOf(fork));
  const [x, y] = world.data.places.town.xy;
  const place = { x, y };
  return { nodes, place, direct: distance(fork, place), along: pathLength(fork, nodes) };
}
export function pathLength(position, path) {
  let sum = 0,
    p = position;
  for (const next of path) {
    sum += distance(p, next);
    p = next;
  }
  return sum;
}
export function serialize(world, state) {
  const { position: p } = state,
    edge = world.edges[p.edge],
    anchor = distance(p, edge.a) < distance(p, edge.b) ? edge.a : edge.b;
  return JSON.stringify({
    version: 1,
    map: world.data.version,
    position: { x: +p.x.toFixed(2), y: +p.y.toFixed(2), from: edge.a.id, to: edge.b.id, anchor: anchor.id },
    facing: state.facing,
    pages: state.pages,
    keepsakes: state.keepsakes,
    sound: state.sound,
    fair: state.fair,
    expedition: state.expedition,
  });
}
export function restore(world, raw) {
  const state = newJourney(world);
  if (raw === null) return { state, migrated: false };
  const input = JSON.parse(raw),
    p = input?.position;
  if (
    input?.version !== 1 ||
    !Array.isArray(input.pages) ||
    input.pages.length > STOPS.length ||
    typeof input.map !== 'string' || !input.map.trim() ||
    !p ||
    !Number.isFinite(p.x) ||
    !Number.isFinite(p.y) ||
    !Number.isSafeInteger(p.anchor)
  )
    throw Error('无法识别这份旅程存档。');
  for (const page of input.pages)
    if (!recordStop(state, page?.id, page?.choice).ok) throw Error('纪念册中的委托顺序或藏品无效。');
  if (input.keepsakes !== undefined) {
    const items = input.keepsakes;
    if (!Array.isArray(items) || items.length > KEEPSAKES.length || new Set(items).size !== items.length ||
      !items.every(id => KEEPSAKES.some(item => item.id === id))) throw Error('沿途拾珍记录无效。');
    state.keepsakes = items;
  }
  if (['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].includes(input.facing)) state.facing = input.facing;
  state.sound = input.sound === true;
  state.fair = readFair(input.fair);
  state.expedition = readExpedition(input.expedition);
  if (input.map === world.data.version) {
    const edge = world.nodes.get(p.from)?.links.find((e) =>
      (e.a.id === p.from && e.b.id === p.to) || (e.a.id === p.to && e.b.id === p.from));
    if (!edge || distance(p, foot(p, edge.a, edge.b)) > edge.radius + 0.02)
      throw Error('存档位置与当前地图的道路不符。');
    state.position = { x: p.x, y: p.y, edge: edge.index };
    return { state, migrated: false };
  }
  let anchor = world.nodes.get(p.anchor);
  if (!anchor)
    for (const node of world.nodes.values())
      if (!anchor || distance(p, node) < distance(p, anchor)) anchor = node;
  state.position = atNode(world, anchor.id);
  return { state, migrated: true };
}
