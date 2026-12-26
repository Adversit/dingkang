// Positions are in the road survey's local metres: x east, z south, y elevation.
const columns = 401, rows = 401, step = 30, scale = 10;
const west = -3900, north = -8400, headerSize = 24;
const clamp = (value, max) => Math.max(0, Math.min(max, value));
const pair = p => Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);

export function journey(world) {
  const route = world?.route;
  if (!Array.isArray(route) || route.length < 2) throw new RangeError('路线至少需要两个节点。');
  const stops = [], seen = new Set();
  let length = 0;
  for (const [index,node] of route.entries()) {
    if (!Number.isFinite(node?.x) || !Number.isFinite(node.y)) throw new TypeError('路线节点坐标无效。');
    const {x, y:z} = node;
    const key = x + ',' + z;
    if (seen.has(key)) throw new RangeError('路线含有重复节点。');
    seen.add(key);
    const previous = route[index - 1];
    if (previous) {
      if (world.routeEdges && !previous.links?.some(edge =>
        world.routeEdges.has(edge.index) && (edge.a === node || edge.b === node))) {
        throw new RangeError('路线节点之间缺少相连的道路。');
      }
      const next = length + Math.hypot(x - previous.x, z - previous.y);
      if (!Number.isFinite(next) || next <= length) throw new RangeError('路段长度无效。');
      length = next;
    }
    stops.push({x, z, m:length});
  }

  function locate(metres) {
    if (!Number.isFinite(metres)) throw new TypeError('里程必须为有限数值。');
    const m = clamp(metres, length);
    // At an internal vertex follow the next edge. The final vertex keeps its approach bearing.
    let lo = 0, hi = stops.length - 1;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (stops[mid].m <= m) lo = mid;
      else hi = mid;
    }
    const a = stops[lo], b = stops[hi];
    const dx = b.x - a.x, dz = b.z - a.z;
    const heading = Math.atan2(dx, dz);
    if (m === length) return {...b, heading};
    const t = (m - a.m) / (b.m - a.m);
    return {x:a.x + t * dx, z:a.z + t * dz, m, heading};
  }
  return {length, stops, locate};
}

export function decodeTerrain(buffer, origin) {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength !== headerSize + 2 * columns * rows) {
    throw new RangeError('地形数据长度不符。');
  }
  const data = new DataView(buffer);
  if (data.getUint32(0) !== 0x584b5431) throw new Error('地形数据版本不符，需 XKT1。');
  if (data.getInt16(4, true) !== west || data.getInt16(6, true) !== north ||
      data.getUint16(8, true) !== columns || data.getUint16(10, true) !== rows ||
      data.getUint16(12, true) !== step || data.getUint16(14, true) !== scale) {
    throw new RangeError('地形范围、间距或计量单位不符。');
  }
  if (!pair(origin) || data.getUint32(16, true) !== Math.round(origin[0] * 1e7) ||
      data.getUint32(20, true) !== Math.round(origin[1] * 1e7)) {
    throw new RangeError('地形与路网原点不符。');
  }
  const elevation = new Uint16Array(columns * rows);
  for (let i = 0; i < elevation.length; i++) elevation[i] = data.getUint16(headerSize + 2 * i, true);

  function groundAt(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new TypeError('地形采样坐标无效。');
    const gx = clamp((x - west) / step, columns - 1);
    const gz = clamp((z - north) / step, rows - 1);
    const col = Math.min(columns - 2, Math.floor(gx)), row = Math.min(rows - 2, Math.floor(gz));
    const u = gx - col, v = gz - row, i = row * columns + col;
    // Use the same southwest-to-northeast diagonal as the rendered triangles ACB and BCD.
    const b = elevation[i + 1], c = elevation[i + columns];
    const dm = u + v <= 1
      ? (1 - u - v) * elevation[i] + u * b + v * c
      : (1 - v) * b + (1 - u) * c + (u + v - 1) * elevation[i + columns + 1];
    return dm / scale;
  }
  return {elevation, groundAt};
}

function sameTuple(a, b, size) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== size || b.length !== size) return false;
  for (let i = 0; i < size; i++) if (!Number.isFinite(a[i]) || a[i] !== b[i]) return false;
  return true;
}

export function checkBuildings(data, world) {
  if (!sameTuple(data?.origin, world?.data?.origin, 2) || !sameTuple(data.osmBounds, world.data.osmBounds, 4)) {
    throw new RangeError('建筑与路网原点或范围不符。');
  }
  if (!Array.isArray(data.buildings)) throw new TypeError('建筑图层缺少轮廓列表。');
  const [lon, lat] = data.origin;
  const [left, bottom, right, top] = data.osmBounds;
  if (left >= right || bottom >= top || lon < left || lon > right || lat < bottom || lat > top) {
    throw new RangeError('建筑范围无效或不包含路网原点。');
  }
  const sx = 111320 * Math.cos(lat * Math.PI / 180);
  const x0 = (left - lon) * sx, x1 = (right - lon) * sx;
  const z0 = (lat - top) * 111320, z1 = (lat - bottom) * 111320;
  for (const building of data.buildings) {
    const points = building?.points;
    if (!Array.isArray(points) || points.length < 3) throw new RangeError('建筑轮廓需要至少三个顶点。');
    for (const h of [building.heightM, building.estimatedHeightM]) {
      if (h !== null && (building.source === 'supplement' || !Number.isFinite(h) || h <= 0)) {
        throw new RangeError('建筑高度不符合图层约定。');
      }
    }
    const seen = new Set();
    let previous, area = 0;
    for (const point of points) {
      if (!pair(point)) throw new TypeError('建筑顶点坐标无效。');
      const [x, z] = point;
      if (x < x0 || x > x1 || z < z0 || z > z1) throw new RangeError('建筑顶点超出地图范围。');
      const key = x + ',' + z;
      if (seen.has(key)) throw new RangeError('建筑轮廓含有重复顶点。');
      seen.add(key);
      if (previous) area += previous[0] * z - x * previous[1];
      previous = point;
    }
    area += previous[0] * points[0][1] - previous[1] * points[0][0];
    if (!area) throw new RangeError('建筑轮廓面积为零。');
  }
  return data.buildings;
}

// Raster cells are stored as bits, low bit first. The gzip stream also
// verifies the checksum, so truncation cannot silently open up streets.
export async function decodeClearance(blob) {
  const stream=blob.stream().pipeThrough(new DecompressionStream('gzip'));
  const bytes=await new Response(stream).arrayBuffer();
  if(bytes.byteLength!==2400*2400/8)throw new RangeError('林地净空图层大小不正确');
  return new Uint8Array(bytes);
}
