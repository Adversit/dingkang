import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { crc32, inflateSync } from 'node:zlib';

const directory = new URL('../public/apps/xilizhuang-koutou/data/', import.meta.url);
const png = readFileSync(new URL('cover.png', directory));
const notice = readFileSync(new URL('COVER.txt', directory), 'utf8');
const roads = JSON.parse(readFileSync(new URL('roads.json', directory), 'utf8'));
const digest = '38326c4da0b12227cacdd723b220d7032ff267d78e931a1e0145dbea039341f1';
const side = 1200;

function decode() {
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const chunks = [];
  for (let start = 8; start < png.length;) {
    const size = png.readUInt32BE(start);
    const end = start + 8 + size;
    const type = png.toString('ascii', start + 4, start + 8);
    assert.equal(png.readUInt32BE(end), crc32(png.subarray(start + 4, end)), type + ' CRC');
    chunks.push({ type, bytes: png.subarray(start + 8, end) });
    start = end + 4;
  }
  // Numeric texture: no palette, transfer function, gamma, transparency or colour profile.
  assert.deepEqual(chunks.map(chunk => chunk.type), ['IHDR', 'IDAT', 'IEND']);
  const header = chunks[0].bytes;
  assert.equal(header.readUInt32BE(0), side);
  assert.equal(header.readUInt32BE(4), side);
  assert.deepEqual([...header.subarray(8)], [8, 0, 0, 0, 0]);
  const raw = inflateSync(chunks[1].bytes);
  assert.equal(raw.length, (side + 1) * side);
  const grid = Buffer.alloc(side * side);
  for (let row = 0; row < side; row++) {
    const offset = row * (side + 1);
    assert.equal(raw[offset], 0, 'Expected filter 0 on row ' + row);
    raw.copy(grid, row * side, offset + 1, offset + 1 + side);
  }
  return grid;
}

test('WorldCover is the verified native class grid with exactly six classes in this window', () => {
  const grid = decode();
  const histogram = {};
  for (const code of grid) histogram[code] = (histogram[code] ?? 0) + 1;
  assert.deepEqual(histogram, { 10: 141606, 30: 523417, 40: 628071, 50: 90962, 60: 11503, 80: 44441 });
  assert.equal(createHash('sha256').update(grid).digest('hex'), digest);
});

test('pixel centres match independent source samples on all four sides and at road landmarks', () => {
  const grid = decode();
  const [lon, lat] = roads.origin;
  assert.deepEqual(roads.origin, [114.3404406, 38.5955602]);
  const sx = 111320 * Math.cos(lat * Math.PI / 180);
  // Original COG columns and rows read independently from the native N36E114 tile.
  function sample([x, z], sourceX, sourceY, code) {
    const col = Math.floor((x + 3900) / 10);
    const row = Math.floor((z + 8400) / 10);
    const easting = 10 * col - 3895;
    const southing = 10 * row - 8395;
    assert.equal(Math.round((lon + easting / sx - 114) * 12000 - 0.5), sourceX);
    assert.equal(Math.round((39 - lat + southing / 111320) * 12000 - 0.5), sourceY);
    assert.equal(grid[row * side + col], code);
  }
  sample([-3895, -8395], 3548, 3948, 30);
  sample([8095, -8395], 5201, 3948, 40);
  sample([-3895, 3595], 3548, 5240, 10);
  sample([8095, 3595], 5201, 5240, 40);
  sample(roads.places.village.xy, 4085, 4853, 50);
  sample(roads.places.town.xy, 4622, 4719, 50);
  sample([2375, -3615], 4412, 4463, 80);
  sample([3155, -1855], 4520, 4653, 60);
});

test('the downloadable classification documents the source, attribution, licence and local transformation', () => {
  for (const value of [
    '© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium',
    'https://doi.org/10.5281/zenodo.7254221', 'https://creativecommons.org/licenses/by/4.0/',
    'https://esa-worldcover.org/en/data-access', 'ESA_WorldCover_10m_2021_v200_N36E114_Map.tif',
    '重投影', '8 位灰阶', '10 米', digest, ...roads.origin.map(String),
  ]) assert.ok(notice.includes(value), 'Missing ' + value);
});
