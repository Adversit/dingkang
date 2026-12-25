"""Build the game's ODbL road graph from the documented Hebei PBF, with pyosmium."""

import argparse
import importlib.util
import json
from collections import deque
from hashlib import file_digest, md5
from heapq import heappop, heappush
from math import cos, radians
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('road_audit', ROOT / 'specs/006-xilizhuang-koutou/audit-map.py')
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)
MD5 = '9631928ef6b22693dbb5baaa88f0ff57'


def project(point):
    lon, lat = point
    return [round((lon - audit.VILLAGE[0]) * 111320 * cos(radians(audit.VILLAGE[1])), 1),
            round((audit.VILLAGE[1] - lat) * 111320, 1)]


class MapSurvey(audit.RoadAudit):
    def __init__(self):
        super().__init__()
        self.types = {}
        self.footprints = []
        self.reservoir = []

    def area(self, area):
        if not area.from_way() and area.orig_id() == 3009608:
            for ring in area.outer_rings():
                self.reservoir.append([project((n.location.lon, n.location.lat)) for n in ring if n.location.valid()])

    def way(self, way):
        if way.tags.get('highway'):
            before = sum(self.candidates.values())
            super().way(way)
            if sum(self.candidates.values()) > before:
                self.types[way.id] = way.tags.get('highway')
        elif way.tags.get('building') and way.is_closed():
            points = [(n.location.lon, n.location.lat) for n in way.nodes if n.location.valid()]
            if len(points) >= 4 and all(map(audit.in_window, points)):
                self.footprints.append([way.id, [project(p) for p in points[:-1]]])


def trace(edges, start, target):
    parents = {}
    costs = {start: 0}
    pending = [(0, start)]
    while pending:
        distance, current = heappop(pending)
        if distance != costs[current]:
            continue
        if current == target:
            route = [target]
            while route[-1] != start:
                route.append(parents[route[-1]])
            return list(reversed(route)), round(distance)
        for neighbor, length, _ in edges[current]:
            new_cost = distance + length
            if new_cost < costs.get(neighbor, float('inf')):
                costs[neighbor] = new_cost
                parents[neighbor] = current
                heappush(pending, (new_cost, neighbor))
    raise ValueError('The two named places are in different road components')


def build(snapshot):
    with snapshot.open('rb') as handle:
        checksum = file_digest(handle, md5).hexdigest()
    if checksum != MD5:
        raise ValueError('Unexpected PBF checksum. Review source and route before changing the map version.')
    survey = MapSurvey()
    survey.apply_file(str(snapshot), locations=True)
    return road_graph(survey, checksum)


def road_graph(survey, checksum):
    start, end = [min(survey.edges, key=lambda n: audit.metres(survey.points[n], p)) for p in (audit.VILLAGE, audit.TOWN)]
    route, metres = trace(survey.edges, start, end)
    reachable = {start}
    queue = deque([start])
    while queue:
        for neighbor, _, _ in survey.edges[queue.popleft()]:
            if neighbor not in reachable:
                reachable.add(neighbor)
                queue.append(neighbor)
    edges = sorted({(n, m, way) for n in reachable for m, _, way in survey.edges[n] if n < m})
    used = sorted({e[2] for e in edges})
    return {
        'version': 'hebei-20261201-v1', 'source': 'https://download.geofabrik.de/asia/china/hebei.html',
        'license': 'https://www.openstreetmap.org/copyright', 'credit': '© OpenStreetMap contributors',
        'pbfMd5': checksum, 'osmBounds': [114.33, 38.58, 114.40, 38.62], 'origin': list(audit.VILLAGE),
        'places': {'village': {'osm': 6319038470, 'geonames': 8562082, 'xy': project(audit.VILLAGE)},
                   'town': {'osm': 6312235444, 'geonames': 1804712, 'xy': project(audit.TOWN)}},
        'routeMetres': metres, 'windowHighways': sum(survey.highways.values()),
        'nearVillageWays': sorted(survey.near_village),
        'nodes': [[n, *project(survey.points[n])] for n in sorted(reachable)],
        'edges': edges, 'ways': [[w, survey.types[w]] for w in used],
        'route': route, 'buildings': sorted(survey.footprints),
        'reservoir': {'osmRelation': 3009608, 'rings': survey.reservoir},
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('snapshot', type=Path)
    parser.add_argument('--output', type=Path, default=ROOT / 'public/apps/xilizhuang-koutou/data/roads.json')
    args = parser.parse_args()
    data = build(args.snapshot)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False) + '\n', encoding='utf-8')
    print(len(data['nodes']), 'nodes,', len(data['edges']), 'edges,', len(data['ways']), 'ways;', data['routeMetres'], 'm')
