import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const dir = new URL('../public/apps/xilizhuang-koutou/data/', import.meta.url);
const raw = readFileSync(new URL('terrain.bin', dir));
const roads = JSON.parse(readFileSync(new URL('roads.json', dir), 'utf8'));
const notice = readFileSync(new URL('TERRAIN.txt', dir), 'utf8');
const digest = 'b48195d39d247784bee658dd49e8bd0290e289db3031bb1845ae46e9cc4b39ad';
const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
const u16 = offset => view.getUint16(offset, true);
const x0 = view.getInt16(4, true), z0 = view.getInt16(6, true);
const cols = u16(8), rows = u16(10), step = u16(12), scale = u16(14);

test('XKT1 uses the local road origin, inclusive bounds and a complete 24-byte little-endian header', () => {
  assert.equal(raw.toString('ascii', 0, 4), 'XKT1');
  assert.deepEqual([x0, z0, cols, rows, step, scale], [-3900, -8400, 401, 401, 30, 10]);
  assert.deepEqual([view.getUint32(16, true), view.getUint32(20, true)], roads.origin.map(v => Math.round(v * 1e7)));
  assert.deepEqual([x0 + (cols - 1) * step, z0 + (rows - 1) * step], [8100, 3600]);
  assert.equal(raw.length, 24 + rows * cols * 2);
  assert.equal(createHash('sha256').update(raw).digest('hex'), digest);
});

test('independent DEM spot samples match north-to-south rows and west-to-east columns', () => {
  function point(x, z) {
    const c = (x - x0) / step, r = (z - z0) / step;
    assert.ok(Number.isInteger(c) && c >= 0 && c < cols);
    assert.ok(Number.isInteger(r) && r >= 0 && r < rows);
    return u16(24 + 2 * (r * cols + c)) / scale;
  }
  const samples = [
    [-3900, -8400, 331.0], [8100, -8400, 239.3],
    [-3900, 3600, 291.6], [8100, 3600, 199.3],
    [0, 0, 202.3], [3900, -1260, 182.3], [2370, -3600, 198.0], [2100, -2400, 205.2],
    [4440, 3540, 153.8], [-2550, 810, 429.2],
  ];
  for (const [x, z, expected] of samples) assert.equal(point(x, z), expected, 'point ' + x + ',' + z);
  let min = Infinity, max = -Infinity;
  for (let i = 24; i < raw.length; i += 2) {
    min = Math.min(min, u16(i));
    max = Math.max(max, u16(i));
  }
  assert.deepEqual([min, max], [1538, 4292]);
  const positions = new Map(roads.nodes.map(([id, x, z]) => [id, [x, z]]));
  for (const id of roads.route) {
    const [x, z] = positions.get(id);
    assert.ok(x >= x0 && z >= z0 && x <= x0 + (cols - 1) * step && z <= z0 + (rows - 1) * step);
  }
});

test('terrain reuse notice includes the modified-data attribution, disclaimer, source, datum and hash', () => {
  for (const item of [
    'produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014',
    '© Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA',
    'all rights reserved.', '任何使用均不承担责任', 'https://doi.org/10.5270/ESA-c5d3d65',
    'copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf',
    'Copernicus_DSM_COG_10_N38_00_E114_00_DEM.tif', 'EPSG:3855', 'EGM2008', '双线性', digest,
  ]) assert.ok(notice.includes(item), 'Missing ' + item);
});
