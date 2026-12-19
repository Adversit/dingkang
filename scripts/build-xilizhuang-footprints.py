"""Extract 3D-GloBFP 2282 with CC BY 4.0 outlines and ODbL review flags. Python 3.11+, no network."""
import argparse
import io
import math
import struct
from collections import Counter
from hashlib import file_digest
from pathlib import Path
from zipfile import ZipFile

from xilizhuang_footprint_geometry import (
    DATA, LICENSE, ODBL, ORIGIN, WINDOW, annotate, outline, read_roads, write_output,
)

TILE = '2282_113.75_37.5_115.0_38.75_hebeiCN_shanxiCN'
DIGEST = '06df64e6fe7cc083b3d81a7ebe7455fdeea8983c7caeee3147c77b88756831e4'
SOURCE = 'https://doi.org/10.6084/m9.figshare.28904453.v4'
OUTPUT = DATA / 'footprints.json'


def height(field):
    if not field.strip():
        return None
    estimate = float(field)
    return round(estimate, 1) if math.isfinite(estimate) and estimate > 0 else None


def polygons(stream, index, dbf, counts):
    """Read only shape boundaries and their source height. Record and part indices are 1-based."""
    header = stream.read(100)
    if struct.unpack_from('<ii', header, 28) != (1000, 5) or header[28:] != index[28:100]:
        raise ValueError('Expected matching polygon SHP and SHX')
    fields = dbf.read(97)
    rows, start, stride = struct.unpack_from('<IHH', fields, 4)
    if (start, stride) != (97, 49) or fields[64:70] != b'Height' or len(index) != 100 + rows * 8:
        raise ValueError('The source row count or height field has changed')
    counts['sourceRecords'] = rows
    west, south, east, north = WINDOW
    for record in range(1, rows + 1):
        offset, length = struct.unpack_from('>II', index, 100 + (record - 1) * 8)
        if stream.tell() != offset * 2 or struct.unpack('>II', stream.read(8)) != (record, length):
            raise ValueError(f'SHP/SHX alignment failed at {record}')
        data = stream.read(length * 2)
        kind, left, bottom, right, top = struct.unpack_from('<i4d', data)
        if kind != 5:
            raise ValueError(f'Unexpected polygon type at {record}')
        if left > east or right < west or bottom > north or top < south:
            continue
        counts['intersectingRecords'] += 1
        dbf.seek(start + (record - 1) * stride)
        values = dbf.read(stride)
        if len(values) != stride or values[0] != 32:
            raise ValueError(f'Missing attribute record at {record}')
        estimate = height(values[25:49])
        parts, total = struct.unpack_from('<II', data, 36)
        first = 44 + parts * 4
        offsets = [*struct.unpack_from(f'<{parts}I', data, 44), total]
        if offsets[0] != 0 or first + 16 * total != len(data):
            raise ValueError(f'Malformed points at {record}')
        counts['intersectingRings'] += parts
        for part, (a, b) in enumerate(zip(offsets, offsets[1:]), start=1):
            coords = list(struct.iter_unpack('<dd', data[first + 16*a:first + 16*b]))
            status, points = outline(coords)
            counts[status] += 1
            if points:
                yield {'id': record, 'part': part, 'points': points, 'heightM': None, 'estimatedHeightM': estimate}
    if stream.read(1):
        raise ValueError('Unexpected trailing SHP records')


def build(archive):
    roads = read_roads()
    with archive.open('rb') as source:
        if file_digest(source, 'sha256').hexdigest() != DIGEST:
            raise ValueError('Expected the original 3D-GloBFP tile 2282 from Figshare v4')
    counts = Counter()
    with ZipFile(archive) as z:
        if b'GCS_WGS_1984' not in z.read(TILE + '.prj') or z.testzip() is not None:
            raise ValueError('Invalid CRS or ZIP checksum')
        index = z.read(TILE + '.shx')
        with z.open(TILE + '.shp') as shapes, z.open(TILE + '.dbf') as attrs:
            buildings = list(polygons(io.BufferedReader(shapes), index, io.BufferedReader(attrs), counts))
    if not buildings:
        raise ValueError('Empty window')
    annotate(buildings, roads, counts)
    return {
        'version': '3d-globfp-2282-v4', 'reviewSource': roads['version'],
        'source': SOURCE,
        'contentLicense': LICENSE, 'license': ODBL,
        'credit': 'Che et al. (2025), 3D-GloBFP v4 · Shi et al. (2023), East Asia · CC BY 4.0 / © OpenStreetMap contributors · ODbL 1.0',
        'origin': ORIGIN, 'osmBounds': WINDOW, 'buildings': buildings,
    }, counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path, help='https://ndownloader.figshare.com/files/54101498')
    parser.add_argument('--check', action='store_true', help='Compare all bytes without modifying the published file')
    args = parser.parse_args()
    layer, counts = build(args.archive)
    write_output(OUTPUT, layer, counts, args.check)


if __name__ == '__main__':
    main()
