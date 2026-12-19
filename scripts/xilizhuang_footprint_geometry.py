"""Independent geometry and overlay flags in the 006 projected metre frame."""
import json
import math
from collections import defaultdict
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / 'public/apps/xilizhuang-koutou/data'
LICENSE = 'https://creativecommons.org/licenses/by/4.0/'
ODBL = 'https://opendatacommons.org/licenses/odbl/1-0/'
ORIGIN = [114.3404406, 38.5955602]
WINDOW = [114.33, 38.58, 114.40, 38.62]
EAST_SCALE = 111320 * math.cos(math.radians(ORIGIN[1]))


def project(lon, lat):
    """Centimetre grid for exact edge tests. Axes match build-xilizhuang-map.py."""
    return (round((lon - ORIGIN[0]) * EAST_SCALE * 100), round((ORIGIN[1] - lat) * 11132000))


def crosses(a, b, c, d):
    def side(p, q, r):
        return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])

    if any(max(a[i], b[i]) < min(c[i], d[i]) or max(c[i], d[i]) < min(a[i], b[i]) for i in (0, 1)):
        return False
    return side(a, b, c) * side(a, b, d) <= 0 and side(c, d, a) * side(c, d, b) <= 0


def outline(vertices):
    if len(vertices) < 4 or vertices[0] != vertices[-1]:
        raise ValueError('Expected a closed building ring')
    west, south, east, north = WINDOW
    if any(not (west <= lon <= east and south <= lat <= north) for lon, lat in vertices):
        return 'crossesBounds', None
    xy = [project(*point) for point in vertices[:-1]]
    if len(set(xy)) != len(xy):
        raise ValueError('Repeated vertex at centimetre precision')
    edges = list(zip(xy, xy[1:] + xy[:1]))
    signed = sum(x * v - y * u for (x, y), (u, v) in edges)
    if signed <= 0:
        raise ValueError('Collapsed ring or unhandled inner ring')
    if signed < 20000:  # Twice one square metre, in square centimetres.
        return 'smallerThanOneSqM', None
    for i, (a, b) in enumerate(edges):
        for j in range(i + 2, len(edges) - int(i == 0)):
            if crosses(a, b, *edges[j]):
                raise ValueError('Self-intersecting outline')
    return 'retained', [[x / 100, y / 100] for x, y in xy]


def read_roads():
    roads = json.loads((DATA / 'roads.json').read_bytes())
    if roads['origin'] != ORIGIN or roads['osmBounds'] != WINDOW:
        raise ValueError('Recheck reference frame before publishing a new building layer')
    return roads


def edges(ring):
    return zip(ring, ring[1:] + ring[:1])


def centroid(ring):
    weight = x = y = 0
    for (a, b), (c, d) in edges(ring):
        cross = a*d - b*c
        x += (a + c) * cross
        y += (b + d) * cross
        weight += cross
    return (x / (3*weight), y / (3*weight)), abs(weight) / 2


def inside(p, ring):
    x, y = p
    result = False
    for (a, b), (c, d) in edges(ring):
        if min(a,c) <= x <= max(a,c) and min(b,d) <= y <= max(b,d) and (x-a)*(d-b) == (y-b)*(c-a):
            return False
        if (b > y) != (d > y) and x < a + (c-a)*(y-b)/(d-b):
            result = not result
    return result


def cuts(a, b, c, d):
    def side(p, q, r):
        return (q[0]-p[0]) * (r[1]-p[1]) - (q[1]-p[1]) * (r[0]-p[0])

    return side(a, b, c) * side(a, b, d) < 0 and side(c, d, a) * side(c, d, b) < 0


def tiles(points, pad=0):
    xs, ys = zip(*points)
    for x in range(math.floor((min(xs)-pad)/100), math.floor((max(xs)+pad)/100)+1):
        for y in range(math.floor((min(ys)-pad)/100), math.floor((max(ys)+pad)/100)+1):
            yield x, y


def touches(ring, segments, dx, dy):
    shifted = [(x+dx, y+dy) for x, y in ring]
    for a, b in segments:
        if inside(a, shifted) or inside(b, shifted) or any(cuts(a, b, c, d) for c, d in edges(shifted)):
            return True
    return False


def around_roads(outlines, roads):
    nodes = {idx: (x, y) for idx, x, y in roads['nodes']}
    by_tile = defaultdict(set)
    for a, b, _ in roads['edges']:
        segment = nodes[a], nodes[b]
        for cell in tiles(segment):
            by_tile[cell].add(segment)
    nearby = {}
    for key, ring in outlines.items():
        candidates = set().union(*(by_tile[cell] for cell in tiles(ring, 20)))
        if candidates:
            nearby[key] = candidates
    return nearby


def road_overlaps(outlines, nearby, dx=0, dy=0):
    return {idx for idx, segments in nearby.items() if touches(outlines[idx], segments, dx, dy)}


def water_overlaps(centres, water):
    bounds = set().union(*(tiles(ring) for ring in water))
    return {idx for idx, point in centres.items()
            if next(tiles([point])) in bounds and any(inside(point, ring) for ring in water)}


def annotate(buildings, roads, counts):
    outlines = {i: feature['points'] for i, feature in enumerate(buildings)}
    centres = {i: centroid(ring)[0] for i, ring in outlines.items()}
    for key, hits in [('waterOverlap', water_overlaps(centres, roads['reservoir']['rings'])),
                      ('roadOverlap', road_overlaps(outlines, around_roads(outlines, roads)))]:
        counts[key] = len(hits)
        for i in hits:
            buildings[i][key] = True


def write_output(output, layer, counts, check):
    content = (json.dumps(layer, ensure_ascii=False, separators=(',', ':')) + '\n').encode()
    if check:
        if output.read_bytes() != content:
            raise ValueError(f'{output.name} differs from the verified source')
    else:
        temporary = output.with_suffix('.json.tmp')
        temporary.write_bytes(content)
        temporary.replace(output)
    print(json.dumps(dict(counts, bytes=len(content), checked=check), sort_keys=True))
