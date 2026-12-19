// Offline map for Google Earth and GIS import. Coordinates come only from the published OSM snapshot.
import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const source = new URL('../public/apps/xilizhuang-koutou/data/roads.json', import.meta.url);
const target = new URL('route.kml', source);
const snapshot = '2026-12-01';
const credit = '© OpenStreetMap contributors · ODbL 1.0';
const east = 111320;
const origin = [114.3404406, 38.5955602];

function requireMap(condition, text) {
  if (!condition) throw new RangeError(text);
}

// Exact inverse of project() in scripts/build-xilizhuang-map.py, including the south-positive axis.
function coordinates([x, y]) {
  requireMap(Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) < 10000 && Math.abs(y) < 10000,
    '坐标不在行唐局部地图范围内。');
  const lon = origin[0] + x / (east * Math.cos(origin[1] * Math.PI / 180));
  const lat = origin[1] - y / east;
  return [lon.toFixed(7), lat.toFixed(7)];
}

function lookAt(points) {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  const [lon, lat] = coordinates([(left + right) / 2, (top + bottom) / 2]);
  const range = Math.ceil(Math.max(right - left, bottom - top) * 1.8);
  return `<LookAt><longitude>${lon}</longitude><latitude>${lat}</latitude><range>${range}</range><altitudeMode>clampToGround</altitudeMode></LookAt>`;
}

function pin(id, label, position, osm, details, style) {
  return `      <Placemark id="${id}">
        <name>${label}</name>
        <description>${details} OSM 节点 ${osm}。${credit} · ${snapshot}</description>
        <styleUrl>#${style}</styleUrl>
        <ExtendedData><Data name="osm_node"><value>${osm}</value></Data></ExtendedData>
        <Point><altitudeMode>clampToGround</altitudeMode><coordinates>${coordinates(position).join(',')}</coordinates></Point>
      </Placemark>`;
}

function line(id, title, label, details, points, metadata) {
  return `    <Folder>
      <name>${title}</name>
      <open>1</open>
      <Placemark id="${id}">
        <name>${label}</name>
        <description>${details} ${credit} · ${snapshot}</description>
        ${lookAt(points)}
        <styleUrl>#${id}-line</styleUrl>
        <ExtendedData>
          <Data name="snapshot"><value>${snapshot}</value></Data>
          ${Object.entries(metadata).map(([key, value]) => `<Data name="${key}"><value>${value}</value></Data>`).join('\n          ')}
        </ExtendedData>
        <LineString>
          <tessellate>1</tessellate>
          <altitudeMode>clampToGround</altitudeMode>
          <coordinates>
            ${points.map(p => coordinates(p).join(',')).join('\n            ')}
          </coordinates>
        </LineString>
      </Placemark>
    </Folder>`;
}

export function buildEarth(roads) {
  requireMap(roads?.version === 'hebei-20261201-v1' && roads.pbfMd5 === '9631928ef6b22693dbb5baaa88f0ff57'
    && roads.origin?.[0] === origin[0] && roads.origin[1] === origin[1], '快照或投影原点改变，请重新核对。');
  const {places: {village, town}, reservoir, route} = roads;
  requireMap(village.osm === 6319038470 && town.osm === 6312235444
    && village.xy.join() === '0,0' && town.xy.join() === '3890.2,-1246.3', '地名点与快照不符。');
  requireMap(route.length === 127 && new Set(route).size === 127 && route[0] === 6317591786
    && route.at(-1) === 6317591834, '候选路线节点数、端点或顺序无效。');
  const nodes = new Map(roads.nodes.map(([id,x,y]) => [id,[x,y]]));
  const edgeKey = (a,b) => a < b ? a + ':' + b : b + ':' + a;
  const edges = new Map(roads.edges.map(([a,b,way]) => [edgeKey(a,b), way]));
  const ways = new Set();
  const road = route.map((id, index) => {
    requireMap(Number.isSafeInteger(id) && nodes.has(id), '候选路线缺少对应节点。');
    if (index) {
      const way = edges.get(edgeKey(route[index-1], id));
      requireMap(Number.isSafeInteger(way) && way > 0, '候选路线发生断边。');
      ways.add(way);
    }
    return nodes.get(id);
  });
  const metres = road.slice(1).reduce((sum, [x,y], i) => sum + Math.hypot(x-road[i][0], y-road[i][1]), 0);
  requireMap(Math.round(metres) === roads.routeMetres && roads.routeMetres === 5322, '候选路线长度异常。');
  const shore = reservoir.rings[0];
  requireMap(reservoir.osmRelation === 3009608 && reservoir.rings.length === 1 && shore.length === 1351
    && shore[0].join() === shore.at(-1).join(), '口头水库外岸线缺失或未闭合。');
  const gap = (position, point) => Math.round(Math.hypot(position[0]-point[0], position[1]-point[1]));
  const start = road[0], end = road.at(-1);
  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>西李庄村到口头镇 · 河北行唐</name>
    <open>1</open>
    <description>橙线为根据公开路网推算的候选路线，约 5.32 公里。蓝线为口头水库外岸线。地名点与道路端点分别标记。
道路快照 ${snapshot} · Geofabrik 河北 · WGS84。原始局部坐标舍入至 0.1 米，实际位置与通行情况待实地核对，不可用于导航。
${credit}。本文件按相同许可提供。
https://www.openstreetmap.org/copyright
https://opendatacommons.org/licenses/odbl/1-0/
地名核对 · GeoNames 8562082、1804712 · CC BY 4.0
https://creativecommons.org/licenses/by/4.0/</description>
    ${lookAt([...road,...shore])}
    <Style id="route-line"><LineStyle><color>ff007aff</color><width>5</width></LineStyle></Style>
    <Style id="lake-line"><LineStyle><color>ffffcf26</color><width>3</width></LineStyle></Style>
    <Style id="place"><IconStyle><scale>0.96</scale></IconStyle><LabelStyle><scale>1.18</scale></LabelStyle></Style>
    <Style id="terminal"><IconStyle><color>ff51afff</color><scale>0.52</scale></IconStyle><LabelStyle><scale>0</scale></LabelStyle></Style>
${line('route', '行唐乡路', '西李庄村 → 口头镇 · 候选路线 5.32 公里',
    '从两地地名点附近的道路节点出发，按相连道路推算。127 个节点，126 段，途经 S241 路段。通行条件待核，不可用于导航。',
    road, {osm_ways:[...ways].join(', '), nodes:road.length, local_metres:metres.toFixed(2)})}
    <Folder>
      <name>村镇地名</name>
      <open>1</open>
${pin('village', '西李庄村', village.xy, village.osm, '河北省石家庄市行唐县。地名点距路线起点约 '+gap(village.xy,start)+' 米。', 'place')}
${pin('town', '口头镇', town.xy, town.osm, '河北省石家庄市行唐县。地名点距路线终点约 '+gap(town.xy,end)+' 米。', 'place')}
    </Folder>
    <Folder>
      <name>路网端点</name>
${pin('start', '起点 · 西李庄村附近', start, route[0], '候选路线的首个道路节点。', 'terminal')}
${pin('end', '终点 · 口头镇附近', end, route.at(-1), '候选路线的末个道路节点。', 'terminal')}
    </Folder>
${line('lake', '水库岸线', '口头水库 · 外岸线', 'OSM 关系 3009608。沿快照的外环绘制，不含岛屿内环，水位变化会影响实际岸线。',
    shore, {osm_relation:reservoir.osmRelation})}
  </Document>
</kml>
`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const text = buildEarth(JSON.parse(readFileSync(source, 'utf8')));
  if (process.argv.length === 2) writeFileSync(target, text, 'utf8');
  else if (process.argv.length === 3 && process.argv[2] === '--check') {
    requireMap(readFileSync(target, 'utf8').replace(/\r\n/g,'\n') === text,
      'route.kml 与 roads.json 不一致，请运行 node scripts/build-hometown-earth.mjs。');
  } else throw new Error('Usage: node scripts/build-hometown-earth.mjs [--check]');
  console.log('route.kml · '+Buffer.byteLength(text)+' UTF-8 bytes');
}
