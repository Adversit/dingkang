"""Read-only audit of a second Geofabrik Hebei PBF against the shipped hometown graph.

Requires osmium. Supply the matching checksum published for that PBF. No writes,
routing advice or external services. The build command still pins the original file.
"""
import argparse
from collections import Counter
from hashlib import file_digest, md5
import json
from pathlib import Path
import runpy

builder = runpy.run_path(str(Path(__file__).with_name('build-xilizhuang-map.py')))
DATA = builder['ROOT'] / 'public/apps/xilizhuang-koutou/data/roads.json'
COLUMNS = ('highway', 'name', 'ref', 'surface', 'access', 'foot', 'bicycle', 'oneway',
           'oneway:bicycle', 'vehicle', 'junction', 'cycleway', 'bicycle:conditional')


class Observation(builder['MapSurvey']):
    def __init__(self, ids, pairs):
        super().__init__()
        self.ids = ids
        self.pairs = pairs
        self.names = {}
        self.labels = {}

    def node(self, n):
        if n.id in self.ids:
            self.names[n.id] = (n.tags.get('name'), (n.location.lon, n.location.lat))

    def way(self, w):
        if w.id in self.pairs:
            chain = [node.ref for node in w.nodes]
            forward = set(zip(chain, chain[1:]))
            tags = {key: w.tags[key] for key in COLUMNS if key in w.tags}
            self.labels[w.id] = {'tags': tags, 'segments': len(self.pairs[w.id]),
                                'along': sum(pair in forward for pair in self.pairs[w.id]),
                                'against': sum((b, a) in forward for a,b in self.pairs[w.id])}
        super().way(w)


def audit(snapshot, digest):
    with snapshot.open('rb') as handle:
        checksum = file_digest(handle, md5).hexdigest()
    if checksum != digest.lower():
        raise ValueError('PBF digest mismatch')
    current = json.loads(DATA.read_text(encoding='utf8'))
    places = current['places']
    expected = {places[key]['osm']: (title, point) for key, title, point in (
        ('village', '西李庄村', builder['audit'].VILLAGE), ('town', '口头镇', builder['audit'].TOWN))}
    by_pair = {(a,b):w for a,b,w in current['edges']}
    trace = current['route']
    pairs = {}
    for u,v in zip(trace, trace[1:]):
        way = by_pair[min(u,v), max(u,v)]
        pairs.setdefault(way, []).append((u,v))
    survey = Observation(expected, pairs)
    survey.apply_file(str(snapshot), locations=True)
    proposed = json.loads(json.dumps(builder['road_graph'](survey, checksum)))
    diff = [k for k in current.keys() | proposed.keys()
            if k not in ('pbfMd5','version') and proposed.get(k) != current.get(k)]
    roads = list(survey.labels.values())
    categories = Counter(item['tags'].get('highway') for item in roads)
    print(json.dumps(dict(source=snapshot.name, checksum=checksum, differences=sorted(diff),
                          observed=survey.names, reference=expected, categories=categories,
                          nodes=len(proposed['nodes']), edges=len(proposed['edges']),
                          route=len(proposed['route']), metres=proposed['routeMetres'],
                          tags=survey.labels), ensure_ascii=False, indent=2))
    if diff or survey.names != expected or survey.labels.keys() != pairs.keys():
        raise SystemExit('Review changes before adopting a new extract.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('snapshot', type=Path)
    parser.add_argument('md5')
    args = parser.parse_args()
    audit(args.snapshot, args.md5)
