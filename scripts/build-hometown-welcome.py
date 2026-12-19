"""Print the same route as the playable map on a lightweight, north-up waiting screen."""
from argparse import ArgumentParser
from pathlib import Path
import json
from math import hypot

root = Path(__file__).resolve().parents[1]
source = root / 'public/apps/xilizhuang-koutou/data/roads.json'
target = root / 'public/assets/portfolio/hometown-route.svg'


def xy(x, z):
    return round(45 + x * .064), round(167 + z * .064)


def simplify(points, tolerance):
    """Preserve both ends and simplify the stroke to its print width."""
    if len(points) < 3:
        return points
    x, y = points[0]
    dx, dy = points[-1][0] - x, points[-1][1] - y
    dist = dx * dx + dy * dy
    def gap(i):
        a, b = points[i][0] - x, points[i][1] - y
        t = max(0, min(1, (a * dx + b * dy) / dist)) if dist else 0
        return hypot(a - t * dx, b - t * dy)
    i = max(range(1, len(points)-1), key=gap)
    if gap(i) <= tolerance:
        return [points[0], points[-1]]
    return simplify(points[:i+1], tolerance)[:-1] + simplify(points[i:], tolerance)


def stroke(points, tolerance):
    return 'M' + ' '.join(f'{x},{z}' for x, z in simplify(points, tolerance))


def draw(data):
    pos = {node: xy(x, z) for node, x, z in data['nodes']}
    journey = [pos[node] for node in data['route']]
    way = stroke(journey, .7)
    water = ''.join(stroke([xy(*point) for point in ring], 1.6)+'Z' for ring in data['reservoir']['rings'])
    roads = []
    chain = []
    for a, b, _ in data['edges']:
        if not chain or chain[-1] != pos[a]:
            if chain:
                roads.append(stroke(chain, 1))
            chain = [pos[a]]
        chain.append(pos[b])
    roads.append(stroke(chain, 1))
    pins = []
    for label, (x, y), color in [('西李庄村', journey[0], '#164a43'), ('口头镇', journey[-1], '#993a27')]:
        pins.append(f'''  <g transform="translate({x} {y})" fill="{color}">
    <circle r="6" stroke="#fff9dc" stroke-width="2.5"/>
    <text y="-24" stroke="#fff9df" stroke-width="5" paint-order="stroke">{label}</text>
  </g>''')
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 348 194" font-family="serif" font-size="19" font-weight="bold" text-anchor="middle">
  <title>西李庄村到口头镇 · 公开路网推算</title>
  <desc>{data["credit"]} · {data["license"]}</desc>
  <defs>
    <linearGradient id="paper" x2=".86" y2=".72">
      <stop stop-color="#fff5d4"/><stop offset=".54" stop-color="#fbefd0"/><stop offset="1" stop-color="#dedfbd"/>
    </linearGradient>
    <linearGradient id="lake" x2=".3" y2="1">
      <stop stop-color="#358380"/><stop offset="1" stop-color="#8cb4a7"/>
    </linearGradient>
    <path id="route" d="{way}"/>
  </defs>
  <rect width="348" height="194" fill="url(#paper)"/>
  <g fill="#a5b797" opacity=".53">
    <path d="M0 32l19 13 12-2 28 21 35-12 32 17 5-2 57 29-46-5-31 4-29-10-31 4-51-6Z"/>
    <path d="M0 70l27-7 22 17 11-1 67 19L0 101ZM348 105l-15 7-7-4-32 12-10-5-59 28 53-3 14 7 56-13Z"/>
    <path d="M71 194l58-21 58 6 37-9 16 3 47-13 61 14v20Z"/>
  </g>
  <circle cx="43" cy="34" r="17" fill="#ce5c39"/>
  <path fill="#fff7de" d="M0 30h28l6-3 12 4h25l-6 2H0Zm20 15h23l7-2 23 4H32Z"/>
  <path fill="url(#lake)" fill-rule="evenodd" d="{water}"/>
  <g fill="none" stroke-linejoin="round" stroke-linecap="round">
    <path d="{''.join(roads)}" stroke="#665532" opacity=".28"/>
    <use href="#route" stroke="#fffbee" stroke-width="7"/>
    <use href="#route" stroke="#c34827" stroke-width="3.5"/>
  </g>
{chr(10).join(pins)}
</svg>
'''


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    svg = draw(json.loads(source.read_text(encoding='utf8')))
    if args.check:
        assert svg == target.read_text(encoding='utf8'), 'Regenerate the route illustration'
    else:
        target.write_text(svg, encoding='utf8', newline='\n')
    print(target.name, len(svg.encode('utf8')), 'bytes')
