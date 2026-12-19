import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'

const read = name => readFileSync(new URL('../public/apps/xilizhuang-koutou/' + name, import.meta.url))
const data = name => JSON.parse(read('data/' + name + '.json'))
const roads = data('roads')
const terrain = read('data/terrain.bin')
const buildings = data('footprints').buildings
const supplements = data('footprints-extra').buildings

for (const [place, cx, cz, base, total, estimated, schematic, reviewed, hash] of [
  ['village', 0, 0, 170, 302, 146, 142, 14, 'c9ef17eeb866fe7a3856c93ebb925b620a890853f7372cf164d852d149b50bbc'],
  ['town', 3900, -1230, 150, 802, 546, 202, 54, '1abf1e9f7eefc229a662f439488772fb2331516eed6f9b0e4489bd8694be392e'],
]) {
  test('同尺沙盘 · ' + place + ' · 原始地形、完整建筑与独立路线', () => {
    const glb = gunzipSync(read('compare/' + place + '.bin'))
    assert.equal(createHash('sha256').update(glb).digest('hex'), hash)
    assert.equal(glb.toString('ascii', 0, 4), 'glTF')
    assert.equal(glb.readUInt32LE(4), 2)
    assert.equal(glb.readUInt32LE(8), glb.length)
    assert.equal(glb.toString('ascii', 16, 20), 'JSON')
    const end = 20 + glb.readUInt32LE(12)
    const start = end + 8
    const g = JSON.parse(glb.toString('utf8', 20, end))
    assert.equal(glb.readUInt32LE(end + 4), 0x004e4942)
    assert.equal(start + glb.readUInt32LE(end), glb.length)
    assert.deepEqual(g.buffers, [{ byteLength: glb.length - start }])
    assert.equal(g.images.length, 3)
    for (const image of g.images) {
      assert.equal(image.uri, undefined)
      const view = g.bufferViews[image.bufferView]
      const offset = start + (view.byteOffset ?? 0)
      assert.equal(glb.readUInt32BE(offset), 0x89504e47)
      assert.ok(offset + view.byteLength <= glb.length)
    }
    function positions(node) {
      const a = g.accessors[g.meshes[node.mesh].primitives[0].attributes.POSITION]
      const v = g.bufferViews[a.bufferView]
      assert.deepEqual([a.componentType, a.type], [5126, 'VEC3'])
      const offset = start + (v.byteOffset ?? 0) + (a.byteOffset ?? 0)
      return Array.from({ length: a.count }, (_, i) =>
        [0, 4, 8].map(b => glb.readFloatLE(offset + i * (v.byteStride ?? 12) + b)))
    }

    const root = g.nodes[g.scenes[g.scene].nodes[0]]
    const layers = root.children.map(i => g.nodes[i])
    const m = root.extras
    assert.deepEqual(m.center, [cx, cz])
    assert.deepEqual(root.matrix.slice(12, 15), [0 - cx, -base, 0 - cz])
    assert.deepEqual([m.baseMetres, m.spanMetres], [base, 1200])
    assert.deepEqual(m.origin, [114.3404406, 38.5955602])
    assert.match(m.data, /OpenStreetMap contributors ODbL 1.0.*GeoNames CC BY 4.0.*Che.*Shi.*CC BY 4.0.*Overture Maps Foundation ODbL 1.0.*ESA WorldCover project 2021/)
    assert.match(m.elevation, /Copernicus WorldDEM-30/)
    assert.match(m.note, /楼高未经实地测量.*不能用于导航/)

    const inside = ([x, z]) => Math.abs(x - cx) <= 600 && Math.abs(z - cz) <= 600
    const ground = positions(layers.find(n => n.name.startsWith('地形')))
    assert.equal(ground.length, 1681)
    const samples = new Set()
    for (const [x, y, z] of ground) {
      assert.ok(inside([x, z]) && x % 30 === 0 && z % 30 === 0)
      const i = 401 * ((z + 8400) / 30) + (x + 3900) / 30
      samples.add(i)
      assert.ok(Math.abs(y - terrain.readUInt16LE(24 + 2 * i) / 10) < 0.001)
    }
    assert.equal(samples.size, 1681)

    const primary = buildings.filter(b => b.points.every(inside))
    const extra = supplements.filter(b => b.points.every(inside))
    assert.deepEqual([primary.length + extra.length, extra.length], [total, schematic])
    assert.ok(primary.every(b => b.heightM === null && b.estimatedHeightM > 0))
    assert.ok(extra.every(b => b.heightM === null && b.estimatedHeightM === null))
    assert.deepEqual([m.footprints, m.estimated, m.schematic, m.reviewed], [total, estimated, schematic, reviewed])
    const homes = layers.find(n => n.name === 'Settlement outlines')
    assert.equal(primary.length - reviewed, estimated)
    assert.equal(homes.extras.review.thin, reviewed)
    assert.equal(homes.extras.review.schematic, schematic)
    assert.equal(Object.values(homes.extras.buildings).reduce((a, b) => a + b), total)
    const key = ([x, z]) => [Math.round(x * 100), Math.round(z * 100)].join()
    const vertices = new Set(homes.children.flatMap(i => positions(g.nodes[i]).map(([x, , z]) => key([x, z]))))
    for (const b of [...primary, ...extra]) assert.ok(b.points.every(p => vertices.has(key(p))), b.id)

    const candidate = layers.find(n => n.name === '候选路线 · 可单独隐藏')
    assert.notEqual(candidate.mesh, layers.find(n => n.name === '公开路网').mesh)
    const line = positions(candidate)
    const stations = roads.nodes.filter(([id, x, z]) => roads.route.includes(id) && inside([x, z]))
    assert.equal(stations.length, 18)
    for (const [, x, z] of stations) assert.ok(line.some(([u, , v]) => Math.hypot(x - u, z - v) < 6))
  })
}
