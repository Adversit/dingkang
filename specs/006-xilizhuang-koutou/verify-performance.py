"""Time three cold loads and sixty seconds of guided walking in isolated Chrome contexts."""
import argparse
import json
import math
from pathlib import Path

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--origin", default="http://127.0.0.1:5184")
parser.add_argument("--output", type=Path, required=True)
args = parser.parse_args()
game_url = args.origin.rstrip("/") + "/apps/xilizhuang-koutou/index.html"
repo = Path(__file__).resolve().parents[2]
world = json.loads((repo / "public/apps/xilizhuang-koutou/data/roads.json").read_text("utf-8"))
nodes = {node_id: (x, y) for node_id, x, y in world["nodes"]}
xs, ys = zip(*nodes.values())


def walk_towards(page, node):
    page.locator("[data-action=map]:visible").first.click()
    route_map = page.locator("#route-map:visible")
    box = route_map.bounding_box()
    w, h = box["width"], box["height"]
    width, height = max(xs) - min(xs), max(ys) - min(ys)
    scale = min((w - 40) / width, (h - 40) / height)
    x, y = nodes[node]
    route_map.click(position={
        "x": (w - width * scale) / 2 + (x - min(xs)) * scale,
        "y": (h - height * scale) / 2 + (y - min(ys)) * scale,
    })
    page.wait_for_selector("[data-action=guide][aria-pressed=true]:visible")


def frame_intervals(page, milliseconds):
    return page.evaluate("""duration => new Promise((resolve, reject) => {
      const deltas = [], guide = document.querySelector('[data-action=guide]');
      let start, previous;
      function sample(now) {
        if (guide.getAttribute('aria-pressed') !== 'true') {
          if (deltas.length) resolve(deltas);
          else reject(Error('The guide did not start walking'));
          return;
        }
        if (previous === undefined) start = now;
        else deltas.push(now - previous);
        previous = now;
        if (now - start >= duration) resolve(deltas);
        else requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    })""", milliseconds)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome")
    report = {"browser": browser.version, "viewport": [390, 844], "dpr": 2,
              "cpuSlowdown": 4, "rttMs": 170, "downMbps": 9, "upMbps": 1.5, "rounds": []}
    for _ in range(3):
        context = browser.new_context(viewport={"width": 390, "height": 844},
                                      device_scale_factor=2, is_mobile=True, has_touch=True)
        page = context.new_page()
        cdp = context.new_cdp_session(page)
        cdp.send("Network.enable")
        cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        cdp.send("Network.emulateNetworkConditions", {
            "offline": False, "latency": 170, "downloadThroughput": 9e6 / 8,
            "uploadThroughput": 1.5e6 / 8, "connectionType": "cellular4g",
        })
        page.add_init_script("""const observer = new MutationObserver(() => {
          if (document.documentElement?.dataset.gameReady === 'true') {
            observer.disconnect();
            requestAnimationFrame(() => { window.firstPlayable = performance.now(); });
          }
        }); observer.observe(document, {attributes: true, subtree: true});""")
        page.goto(game_url, wait_until="domcontentloaded")
        page.wait_for_function("window.firstPlayable > 0")
        ready = round(page.evaluate("window.firstPlayable"))
        # The remote node is 9.4 km along the public road graph from the start.
        intervals = []
        for destination in (6319036316, world["route"][0], 6319036316):
            walk_towards(page, destination)
            intervals.extend(frame_intervals(page, 60000 - sum(intervals)))
            if sum(intervals) >= 60000:
                break
        if sum(intervals) < 60000:
            raise RuntimeError('Three guided legs did not yield sixty seconds of walking')
        ordered = sorted(intervals)
        report["rounds"].append({
            "firstPlayableMs": ready, "sampleMs": round(sum(ordered)), "intervals": len(ordered),
            "p95Ms": round(ordered[math.ceil(.95 * len(ordered)) - 1], 2),
            "medianMs": round(ordered[len(ordered) // 2], 2),
        })
        context.close()
    browser.close()
args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
