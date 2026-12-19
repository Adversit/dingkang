// Run with scripts/build-hometown-models.py, which serves all imports from this checkout.
import * as T from 'three';
import {GLTFExporter} from '/three/examples/jsm/exporters/GLTFExporter.js';
import {createWorld} from '/site/world.mjs';
import {decodeTerrain, checkBuildings, journey} from '/site/fair/geo-data.mjs';
import {createBuildings} from '/site/fair/geo-buildings.mjs';
import {acreage, roadStrips} from '/site/fair/geo-land.mjs';
import {orchard} from '/site/fair/geo-grove.mjs';
const get = async (file, type = 'json') => {
  const r = await fetch('/site/data/' + file);
  if (!r.ok) throw Error(`Cannot load ${file} (${r.status})`);
  return r[type]();
};

const world = createWorld(await get('roads.json'));
const route = journey(world);
const {groundAt} = decodeTerrain(await get('terrain.bin', 'arrayBuffer'), world.data.origin);
const buildings = ['footprints.json', 'footprints-extra.json'];
const footprints = (await Promise.all(buildings.map(async (p) => checkBuildings(await get(p), world)))).flat();
const coverBitmap = await createImageBitmap(await get('cover.png', 'blob'));
const canvas = document.createElement('canvas');
canvas.width = canvas.height = 1200;
const context = canvas.getContext('2d');
context.drawImage(coverBitmap, 0, 0);
coverBitmap.close();
const cover = new Uint8Array(context.getImageData(0, 0, 1200, 1200).data.filter((_, i) => !(i % 4)));
const vegetation = orchard(world, footprints, groundAt, cover);
const surfaces = acreage(world, cover).image.data;
const roads = roadStrips(world, groundAt);
const routeStrips = roadStrips(
  {...world, edges: world.edges.filter((edge) => world.routeEdges.has(edge.index))},
  groundAt
);

const routeColor = new T.Color('#f26725');
const makeMaterial = (name, opts) =>
  Object.assign(new T.MeshStandardMaterial({roughness: 0.87, ...opts}), {name});
const mesh = (name, geo, mat) => Object.assign(new T.Mesh(geo, mat), {name});

function faces(name, {positions, colors}, tint) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  if (colors.length) geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return mesh(
    name,
    geometry,
    makeMaterial(name, {side: T.DoubleSide, color: tint ?? 0xffffff, vertexColors: !!colors.length})
  );
}
const vertex = new T.Vector3();

// Clip each road triangle to the four block boundaries, interpolating altitude and RGB.
function ribbon(input, x, z, highlight) {
  const g = input.geometry,
    {position, color} = g.attributes;
  const positions = [],
    colors = [];
  const indices = Array.from(g.index.array);
  for (let i = 0; i < indices.length; i += 3) {
    let polygon = indices
      .slice(i, i + 3)
      .map((j) => [
        position.getX(j),
        position.getY(j),
        position.getZ(j),
        color.getX(j),
        color.getY(j),
        color.getZ(j)
      ]);
    for (const [axis, sign, edge] of [
      [0, 1, x + 600],
      [0, -1, x - 600],
      [2, 1, z + 600],
      [2, -1, z - 600]
    ]) {
      const clipped = [];
      for (let k = 0; k < polygon.length; k++) {
        const a = polygon[k],
          b = polygon[(k + 1) % polygon.length];
        const inside = (a[axis] - edge) * sign <= 0;
        if (inside) clipped.push(a);
        if (inside !== (b[axis] - edge) * sign <= 0) {
          const t = (edge - a[axis]) / (b[axis] - a[axis]);
          clipped.push(a.map((e, j) => e + t * (b[j] - e)));
        }
      }
      polygon = clipped;
    }
    for (let n = 2; n < polygon.length; n++) {
      const a = polygon[0],
        b = polygon[n - 1],
        c = polygon[n];
      if (Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) < 0.001) continue;
      for (const p of [a, b, c]) {
        positions.push(p[0], p[1] + (highlight ? 0.39 : 0), p[2]);
        if (highlight) {
          const brightness = 0.57 + 0.56 * p[3];
          colors.push(...routeColor.toArray().map((e) => Math.min(1, e * brightness)));
        } else colors.push(...p.slice(3));
      }
    }
  }
  if (!positions.length) throw Error('empty road');
  return faces(highlight ? '候选路线 · 可单独隐藏' : '公开路网', {positions, colors});
}

// Bake shared grove instances. Only the crowns carry a per-tree colour.
function trees(x, z) {
  const positions = [],
    colors = [];
  const transform = new T.Matrix4(),
    color = new T.Color();
  let count = 0;
  for (const b of vegetation.children) {
    const g = b.geometry,
      a = g.attributes;
    for (let k = 0; k < b.count; k++) {
      b.getMatrixAt(k, transform);
      vertex.setFromMatrixPosition(transform);
      if (Math.abs(vertex.x - x) > 594 || Math.abs(vertex.z - z) > 594) continue;
      if (b.instanceColor) {
        b.getColorAt(k, color);
        count++;
      } else color.copy(b.material.color);
      const n = g.index?.count ?? a.position.count;
      for (let i = 0; i < n; i++) {
        const j = g.index?.getX(i) ?? i;
        vertex.fromBufferAttribute(a.position, j).applyMatrix4(transform);
        positions.push(vertex.x, vertex.y, vertex.z);
        if (a.color)
          colors.push(color.r * a.color.getX(j), color.g * a.color.getY(j), color.b * a.color.getZ(j));
        else colors.push(color.r, color.g, color.b);
      }
    }
  }
  const result = faces('秋林 · 示意', {positions, colors});
  result.userData.treeCount = count;
  return result;
}

function fieldMaterial(x, z) {
  const n = 1024,
    values = new Uint8Array(n * n * 4);
  const wheat = [
    [207, 179, 95],
    [217, 191, 119],
    [195, 158, 77],
    [184, 179, 89],
    [168, 168, 88],
    [203, 175, 92]
  ];
  const neutral = [
    [154, 164, 100],
    [94, 124, 75],
    [209, 193, 156],
    [47, 135, 143]
  ];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = x - 600 + ((i + 0.5) * 1200) / n,
        b = z - 600 + ((j + 0.5) * 1200) / n;
      const at = 4 * (Math.floor((b + 8400) / 10) * 1200 + Math.floor((a + 3900) / 10));
      const f = a * 0.966 - b * 0.259,
        g = b * 0.966 + a * 0.259;
      const seed = (Math.imul(Math.floor(f / 113), 179711) + Math.imul(Math.floor(g / 28), 971)) >>> 0;
      const band = surfaces[at + 3] >= 128 ? 3 : surfaces[at] ? 1 : surfaces[at + 2] ? 2 : 0;
      const field = surfaces[at + 1] && band === 0;
      const fill = field ? wheat[seed % 6] : neutral[band];
      const offset = 4 * (j * n + i),
        shade = field && (g - 28 * Math.floor(g / 28) < 0.9 || f - 113 * Math.floor(f / 113) < 0.8) ? 0.91 : 1;
      for (let c = 0; c < 3; c++) values[offset + c] = Math.round(fill[c] * shade);
      values[offset + 3] = 255;
    }
  const texture = new T.DataTexture(values, n, n);
  texture.colorSpace = T.SRGBColorSpace;
  texture.name = 'WorldCover · 2021';
  texture.generateMipmaps = true;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  return makeMaterial('田野与聚落', {map: texture});
}

function block(cx, cz, base) {
  const geo = new T.PlaneGeometry(1200, 1200, 40, 40).rotateX(-Math.PI / 2).translate(cx, 0, cz);
  const {position, uv} = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    position.setY(i, groundAt(position.getX(i), position.getZ(i)));
    uv.setY(i, 1 - uv.getY(i));
  }
  geo.computeVertexNormals();
  const top = mesh('地形 · 30 m 格网', geo, fieldMaterial(cx, cz));
  const baseColors = [0x103b3e, 0xe0b165, 0x325853, 0x9d764e];
  const levelOffsets = [0, 5, 7, 13];
  const positions = [],
    colors = [];
  const ring = [];
  for (let i = 0; i < 40; i++) ring.push(i);
  for (let i = 0; i < 40; i++) ring.push(40 + 41 * i);
  for (let i = 0; i < 40; i++) ring.push(1680 - i);
  for (let i = 0; i < 40; i++) ring.push(1640 - 41 * i);
  ring.forEach((id, i) => {
    const next = ring[(i + 1) % ring.length];
    const at = (n, level) => [
      position.getX(n),
      level === 4 ? position.getY(n) : base + levelOffsets[level],
      position.getZ(n)
    ];
    const add = (p, color) => {
      positions.push(...p);
      colors.push(...color.toArray());
    };
    for (let k = 0; k < 4; k++) {
      const c = new T.Color(baseColors[k]);
      const a = at(id, k),
        b = at(id, k + 1),
        d = at(next, k),
        e = at(next, k + 1);
      for (const p of [a, b, d, d, b, e]) add(p, c);
    }
    for (const p of [[cx, base, cz], at(id, 0), at(next, 0)]) add(p, new T.Color(baseColors[0]));
  });
  return [top, faces('松石与铜 · 底座', {positions, colors})];
}

// Preserve complete footprints and the layer order used in the published GLBs.
async function make(id, x, z, baseMetres) {
  const footprintSubset = footprints.filter((f) =>
    f.points.every(([a, b]) => Math.abs(a - x) <= 600 && Math.abs(b - z) <= 600)
  );
  const group = new T.Group();
  group.name = id === 'village' ? '西李庄村 · 乡土沙盘' : '口头镇 · 乡土沙盘';
  group.position.set(-x, -baseMetres, -z);
  const homes = createBuildings(footprintSubset, groundAt);
  const {low} = homes.userData.buildings,
    {schematic} = homes.userData.review;
  const forest = trees(x, z);
  const stats = {
    center: [x, z],
    baseMetres,
    spanMetres: 1200,
    footprints: footprintSubset.length,
    reviewed: low,
    schematic,
    estimated: footprintSubset.length - low - schematic,
    illustrativeTrees: forest.userData.treeCount,
    origin: world.data.origin,
    axes: 'X east, Y up, Z south. Metres. EGM2008. Surface relief, not for navigation.',
    data: '© OpenStreetMap contributors ODbL 1.0 • GeoNames CC BY 4.0 • Che et al. v4, Shi et al. CC BY 4.0 • Overture Maps Foundation ODbL 1.0 • © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium',
    elevation:
      'produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.',
    sources:
      'https://github.com/Adversit/dingkang/tree/c4988387c80f73ca56940e9d2d26bb5f6d70983a/public/apps/xilizhuang-koutou/data',
    link: 'https://dingkang.vercel.app/?app=xilizhuang-koutou&map=' + id,
    note: '地表数据及房屋轮廓源于公开资料。外观和树木为创作，楼高未经实地测量。橙线为候选路段，不能用于导航。'
  };
  group.userData = stats;
  const surfacesByMaterial = new Map();
  for (const item of homes.children) {
    const m = item.material;
    if (!surfacesByMaterial.has(m)) {
      surfacesByMaterial.set(
        m,
        makeMaterial(m.map?.name ?? '薄轮廓', {
          color: m.color,
          side: m.side,
          vertexColors: m.vertexColors,
          map: m.map
        })
      );
    }
    item.material = surfacesByMaterial.get(m);
    const {color} = item.geometry.attributes;
    // glTF vertex attributes respect four-byte alignment.
    const packed = new Uint8Array(color.count * 4);
    for (let k = 0; k < color.count; k++) {
      packed.set(color.array.subarray(k * 3, k * 3 + 3), 4 * k);
      packed[4 * k + 3] = 255;
    }
    item.geometry.setAttribute('color', new T.Uint8BufferAttribute(packed, 4, true));
  }
  group.add(
    ...block(x, z, baseMetres),
    ribbon(roads, x, z, false),
    homes,
    forest,
    ribbon(routeStrips, x, z, true)
  );
  group.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(group);
  group.traverse((item) => {
    if (!item.geometry) return;
    const {normal} = item.geometry.attributes;
    for (let j = 0; j < normal.count; j++) {
      vertex.fromBufferAttribute(normal, j);
      if (!Number.isFinite(vertex.x + vertex.y + vertex.z)) throw Error(`Non-finite normal ${item.name} ${j}`);
      if (vertex.length() < 0.01) throw Error('Zero normal ' + item.name + ' ' + j);
    }
  });
  const output = await new GLTFExporter().parseAsync(group, {binary: true});
  const link = document.createElement('a');
  link.download = id + '.glb';
  link.href = URL.createObjectURL(new Blob([output], {type: 'model/gltf-binary'}));
  document.body.append(link);
  link.click();
  return {id, ...stats, extent: [box.min.toArray(), box.max.toArray()], bytes: output.byteLength};
}

if (route.stops.length !== 127) throw Error('Expected 127 points in the candidate route');
export function exportBlock(id) {
  if (id === 'village') return make(id, 0, 0, 170);
  if (id === 'town') return make(id, 3900, -1230, 150);
  throw Error('Unknown block ' + id);
}
