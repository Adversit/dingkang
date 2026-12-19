"""Rebuild the optional footprint layer offline. Python 3.11+, PyArrow parquet."""
import argparse
import json
import struct
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path

from pyarrow.parquet import ParquetFile

from xilizhuang_footprint_geometry import (
    DATA, LICENSE, ODBL, ORIGIN, WINDOW, annotate, crosses, edges, inside, outline,
    read_roads, tiles, write_output,
)

SOURCE = ('https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/2026-12-16.0/'
          'theme=buildings/type=building/part-00478-fe9ae384-a429-51c8-9e33-cb19b3c707b2-c000.zstd.parquet')
DIGEST = 'be9e25452f044d7621fad42730d5c6693d368111d9cb3859276c2523cb41f205'
OUTPUT = DATA / 'footprints-extra.json'
BASE = DATA / 'footprints.json'
SOURCE_DATASET = 'doi:10.5281/zenodo.8174931'


def candidates(parquet, counts):
    # The 00478 public shard has only one matching row group. An unfiltered local
    # extract of those five columns gives the same byte-checked regional records.
    columns = ['id', 'sources', 'height', 'geometry', 'bbox']
    with ParquetFile(parquet) as source:
        if source.metadata.num_rows == 4885797:
            table = source.read_row_group(65, columns=columns)
        else:
            table = source.read(columns=columns)
    if len(table) != 36461:
        raise ValueError('Expected Overture 00478, row group 65')
    west, south, east, north = WINDOW
    digest = sha256()
    for i, box in enumerate(table['bbox'].to_pylist()):
        if box['xmin'] < west or box['xmax'] > east or box['ymin'] < south or box['ymax'] > north:
            continue
        counts['inWindow'] += 1
        row = 2501469 + i  # First 1-based row after the 65 previous row groups.
        gers = table['id'][i].as_py()
        origin, = table['sources'][i].as_py()
        wkb = table['geometry'][i].as_py()
        digest.update(row.to_bytes(4, 'little'))
        digest.update(gers.encode())
        digest.update(origin['dataset'].encode())
        digest.update(wkb)
        if origin['dataset'] == 'OpenStreetMap':
            counts['osm'] += 1
            continue
        if origin['dataset'] != SOURCE_DATASET or origin['license'] != 'CC-BY-4.0':
            raise ValueError(f'Unexpected outline source at {row}')
        if table['height'][i].as_py() is not None:
            raise ValueError(f'Unexpected height at {row}')
        order, shape, rings, size = struct.unpack_from('<BIII', wkb)
        if (order, shape) != (1, 3):
            raise ValueError(f'Expected little-endian WKB Polygon at {row}')
        if rings != 1:
            counts['multipleRings'] += 1
            continue
        if len(wkb) != 13 + 16 * size:
            raise ValueError(f'Unexpected polygon length at {row}')
        # Overture exterior rings are counterclockwise in longitude and latitude.
        vertices = list(struct.iter_unpack('<dd', wkb[13:]))
        status, points = outline(vertices[::-1])
        if not points:
            counts[status] += 1
            continue
        yield {'id': row, 'part': 1, 'gersId': gers, 'source': 'supplement',
               'points': points, 'heightM': None, 'estimatedHeightM': None}
    if digest.hexdigest() != DIGEST:
        raise ValueError('Window IDs, order, provenance or WKB differ from the pinned Overture release')


def intersects(a, b):
    for i in (0, 1):
        if max(p[i] for p in a) < min(p[i] for p in b) or max(p[i] for p in b) < min(p[i] for p in a):
            return False
    return (any(crosses(p, q, u, v) for p, q in edges(a) for u, v in edges(b))
            or inside(a[0], b) or inside(b[0], a))


def incremental(primary, features, counts):
    grid = defaultdict(set)
    outlines = []

    def register(points):
        for cell in tiles(points):
            grid[cell].add(len(outlines))
        outlines.append([(round(x * 100), round(y * 100)) for x, y in points])

    for building in primary:
        register(building['points'])
    for feature in features:
        candidate = feature['points']
        ring = [(round(x * 100), round(y * 100)) for x, y in candidate]
        neighbors = set().union(*(grid[cell] for cell in tiles(candidate)))
        # Priority goes to the existing data, then to earlier rows in release order.
        for index in sorted(neighbors):
            if intersects(ring, outlines[index]):
                counts['overlapsBase' if index < len(primary) else 'overlapsExtra'] += 1
                break
        else:
            register(candidate)
            counts['retained'] += 1
            yield feature


def build(parquet):
    roads = read_roads()
    base = json.loads(BASE.read_bytes())
    if base['origin'] != ORIGIN or base['osmBounds'] != WINDOW or base['reviewSource'] != roads['version']:
        raise ValueError('Primary and supplemental reference frames differ')
    counts = Counter()
    buildings = list(incremental(base['buildings'], candidates(parquet, counts), counts))
    if not buildings:
        raise ValueError('No additional buildings')
    annotate(buildings, roads, counts)
    return {
        'version': 'overture-2026-12-16.0-00478', 'reviewSource': roads['version'],
        'baseVersion': base['version'], 'source': SOURCE,
        'contentLicense': LICENSE, 'license': ODBL,
        'credit': 'Overture Maps Foundation · Shi et al. (2023), East Asia · CC BY 4.0 / © OpenStreetMap contributors · ODbL 1.0',
        'origin': ORIGIN, 'osmBounds': WINDOW, 'buildings': buildings,
    }, counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('parquet', type=Path, help='Local Overture 00478 or unfiltered row group 65')
    parser.add_argument('--check', action='store_true', help='Compare without changing any file')
    args = parser.parse_args()
    layer, counts = build(args.parquet)
    write_output(OUTPUT, layer, counts, args.check)


if __name__ == '__main__':
    main()
