"""Report candidate roads on the 2026-12-01 Hebei OSM snapshot. Requires osmium."""

import argparse
from collections import Counter, defaultdict
from heapq import heappop, heappush
from math import cos, hypot, radians

import osmium


VILLAGE = (114.3404406, 38.5955602)
TOWN = (114.385153, 38.6067559)
ROAD_TYPES = {
    "primary", "secondary", "tertiary", "unclassified", "residential", "service",
    "living_street", "track", "path", "footway", "pedestrian", "steps", "cycleway",
}


def in_window(point):
    x, y = point
    return 114.33 <= x <= 114.40 and 38.58 <= y <= 38.62


def metres(a, b):
    mean_lat = radians((a[1] + b[1]) / 2)
    return 111320 * hypot((a[0] - b[0]) * cos(mean_lat), a[1] - b[1])


class RoadAudit(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.highways = Counter()
        self.candidates = Counter()
        self.buildings = 0
        self.near_village = set()
        self.points = {}
        self.edges = defaultdict(list)

    def way(self, way):
        kind = way.tags.get("highway")
        if not kind and not way.tags.get("building"):
            return
        segment = []
        for node in way.nodes:
            if node.location.valid() and in_window((node.location.lon, node.location.lat)):
                segment.append((node.ref, (node.location.lon, node.location.lat)))
            else:
                segment.append(None)
        if not any(segment):
            return
        if not kind:
            self.buildings += 1
            return
        self.highways[kind] += 1
        foot = way.tags.get("foot")
        restricted = way.tags.get("access") in {"no", "private"}
        if kind not in ROAD_TYPES or foot in {"no", "private"}:
            return
        if restricted and foot not in {"yes", "designated", "permissive"}:
            return
        self.candidates[kind] += 1
        previous = None
        for current in segment:
            if current:
                node_id, point = current
                self.points[node_id] = point
                if metres(point, VILLAGE) <= 600:
                    self.near_village.add(way.id)
                if previous:
                    old_id, old_point = previous
                    length = metres(old_point, point)
                    self.edges[old_id].append((node_id, length, way.id))
                    self.edges[node_id].append((old_id, length, way.id))
            previous = current


def shortest_path(edges, start, end):
    costs = {start: 0}
    parents = {}
    pending = [(0, start)]
    while pending:
        distance, node = heappop(pending)
        if node == end:
            sequence = []
            while node != start:
                node, way_id = parents[node]
                if not sequence or way_id != sequence[-1]:
                    sequence.append(way_id)
            return round(distance), list(reversed(sequence))
        if distance != costs[node]:
            continue
        for target, length, way_id in edges[node]:
            cost = distance + length
            if cost < costs.get(target, float("inf")):
                costs[target] = cost
                parents[target] = node, way_id
                heappush(pending, (cost, target))
    return None


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot")
    args = parser.parse_args()
    audit = RoadAudit()
    audit.apply_file(args.snapshot, locations=True)
    anchors = [min(audit.edges, key=lambda n: metres(audit.points[n], p)) for p in (VILLAGE, TOWN)]
    print("highway ways:", sum(audit.highways.values()), "building ways:", audit.buildings)
    print("candidate types:", dict(sorted(audit.candidates.items())))
    print("candidate ways within 600 m of village:", len(audit.near_village))
    print("anchor nodes:", anchors)
    print("anchor distances (m):", [round(metres(audit.points[n], p)) for n, p in zip(anchors, (VILLAGE, TOWN))])
    print("candidate route (m, way IDs):", shortest_path(audit.edges, *anchors))
