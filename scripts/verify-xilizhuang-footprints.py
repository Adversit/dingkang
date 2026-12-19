"""Compare published outlines with independent geographic layers. Local files only."""
import argparse
import json
import math
from hashlib import sha256
from pathlib import Path
from statistics import median

from xilizhuang_footprint_geometry import DATA, around_roads, centroid, read_roads, road_overlaps, water_overlaps

# Row-major pixels in the documented 006 rectangle, no reprojection or resampling.
# File, width, height, first centre (game metres), x/y scale, built class, checksum.
SAMPLES = [
    ('wsf2019', 779, 445, -902.422762241, -2716.90408269, 7.815723891, 10.000045743, 255,
     '99d7e4914a4f189b06842f08b48b3560f0cec0deb7a4ca0eb96e94d820802658'),
    ('esa2021', 840, 480, -904.751295322, -2716.00020267, 7.250353364, 9.276666667, 50,
     '3e0678f76d4d381954145acb3dc884e24f99fe6f6395756c7327d56ae7c5a1d9'),
]


def road_check(outlines, roads, groups, flagged):
    nearby = around_roads(outlines, roads)
    offsets = [(0, 0)] + [(k*u, k*v) for k in (5, 10, 20) for u, v in [(1, 0), (-1, 0), (0, 1), (0, -1)]]
    result = {}
    for dx, dy in offsets:
        hit = road_overlaps(outlines, nearby, dx, dy)
        result[f'{dx},{dy}'] = {name: len(hit & ids) for name, ids in groups.items()}
        if (dx, dy) == (0, 0):
            if hit != flagged:
                raise ValueError('Road flags are out of date')
            result['sampleIDs'] = {name: sorted(hit & ids)[:5] for name, ids in groups.items()}
    return result


def paired_check(centres, areas, roads):
    known = {key: centroid(ring) for key, ring in roads['buildings']}
    matched = []
    for key, (point, area) in known.items():
        closest = min(centres, key=lambda idx: math.dist(centres[idx], point))
        candidate = centres[closest]
        distance = math.dist(point, candidate)
        reverse = min(known, key=lambda idx: math.dist(known[idx][0], candidate))
        if distance <= 15 and key == reverse and 0.5 <= areas[closest]/area <= 2:
            delta = [round(candidate[i]-point[i], 2) for i in range(2)]
            matched.append([key, closest, *delta, round(distance, 2)])
    return {
        'controlCount': len(known), 'paired': len(matched),
        'medianDxDyDistance': [round(median(v[i] for v in matched), 2) for i in (2, 3, 4)] if matched else None,
        'pairs': matched,
    }


def cover_check(folder, centres, groups, points):
    result = {}
    for name, width, height, x0, y0, sx, sy, built, digest in SAMPLES:
        data = (folder / f'{name}.raw').read_bytes()
        if len(data) != width * height or sha256(data).hexdigest() != digest:
            raise ValueError(f'Unexpected {name} crop')
        hits = set()
        for idx, (x, y) in centres.items():
            i, j = round((x-x0)/sx), round((y-y0)/sy)
            if 0 <= i < width and 0 <= j < height and data[j*width+i] == built:
                hits.add(idx)
        comparison = {}
        for area, ids in groups.items():
            if area == 'window':
                total = len(data)
                occupied = data.count(built)
            else:
                x, y = points[area]['xy']
                total = occupied = 0
                for j in range(height):
                    radius2 = 600**2 - (y0 + sy*j - y)**2
                    if radius2 < 0:
                        continue
                    w = math.sqrt(radius2)
                    left = max(0, math.ceil((x-w-x0)/sx))
                    right = min(width, math.floor((x+w-x0)/sx)+1)
                    row = data[j*width+left:j*width+right]
                    total += len(row)
                    occupied += row.count(built)
            comparison[area] = {'coverPixels': occupied, 'pixels': total, 'centresOnCover': len(hits & ids)}
        result[name] = comparison
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--layer', choices=('base', 'extra', 'all'), default='base')
    parser.add_argument('--cover-dir', type=Path, help='Optional official WSF and WorldCover byte windows')
    args = parser.parse_args()
    base = json.loads((DATA / 'footprints.json').read_bytes())
    roads = read_roads()
    layers = [] if args.layer == 'extra' else [base]
    if args.layer != 'base':
        extra = json.loads((DATA / 'footprints-extra.json').read_bytes())
        if extra['baseVersion'] != base['version']:
            raise ValueError('Recompute supplement against the current primary layer')
        layers.append(extra)
    for layer in layers:
        if layer['reviewSource'] != roads['version'] or any(layer[k] != roads[k] for k in ('origin', 'osmBounds')):
            raise ValueError('The layers use different reference frames')
    records = [f for layer in layers for f in layer['buildings']]
    features = {f"{f.get('source', '')}{f['id']}.{f['part']}": f for f in records}
    outlines = {key: f['points'] for key, f in features.items()}
    if len(outlines) != len(records):
        raise ValueError('Duplicate source record and part')
    centres, areas = {}, {}
    for idx, ring in outlines.items():
        centres[idx], areas[idx] = centroid(ring)
    places = {k: roads['places'][k] for k in ('village', 'town')}
    groups = {'window': set(outlines)}
    for name, place in places.items():
        groups[name] = {key for key, xy in centres.items() if math.dist(xy, place['xy']) <= 600}
    over_water = water_overlaps(centres, roads['reservoir']['rings'])
    flags = {field: {idx for idx, f in features.items() if f.get(field)}
             for field in ('waterOverlap', 'roadOverlap')}
    if over_water != flags['waterOverlap']:
        raise ValueError('Water flags are out of date')
    estimates = [f['estimatedHeightM'] for f in records if f['estimatedHeightM'] is not None]
    report = {
        'roadsVersion': roads['version'], 'layerVersion': '+'.join(layer['version'] for layer in layers),
        'counts': {key: len(ids) for key, ids in groups.items()},
        'estimatedHeightMedianM': median(estimates) if estimates else None,
        'centreInReservoir': sorted(over_water),
        'offsetsEastSouthMetres': road_check(outlines, roads, groups, flags['roadOverlap']),
        'control': paired_check(centres, areas, roads),
    }
    if args.cover_dir:
        report['cover'] = cover_check(args.cover_dir, centres, groups, places)
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
