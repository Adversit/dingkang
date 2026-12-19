"""Offline GLB check for both hometown blocks. Use --write to update compare/*.bin."""

import argparse
import gzip
import hashlib
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "public/apps/xilizhuang-koutou"
MODULE = Path(__file__).with_suffix(".mjs")
FOLDERS = {"site": SITE, "three": ROOT / "node_modules/three"}
TYPES = {
    ".mjs": "text/javascript",
    ".js": "text/javascript",
    ".png": "image/png",
    ".json": "application/json",
    ".bin": "application/octet-stream",
}
PAGE = """<!doctype html><meta charset="utf-8">
<script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script>"""


def serve(route):
    """Resolve the exporter's imports in memory. No server or network fallback."""
    url = urlsplit(route.request.url)
    if url.netloc != "localhost" or route.request.method != "GET":
        return route.abort()
    if url.path == "/":
        return route.fulfill(content_type="text/html; charset=utf-8", body=PAGE)
    if url.path == "/" + MODULE.name:
        path = MODULE
    else:
        folder, _, name = url.path[1:].partition("/")
        if folder not in FOLDERS:
            return route.abort()
        base = FOLDERS[folder].resolve()
        path = (base / name).resolve()
        if not path.is_relative_to(base):
            return route.abort()
    if not path.is_file() or path.suffix not in TYPES:
        return route.fulfill(status=404, body="Not found")
    return route.fulfill(path=path, content_type=TYPES[path.suffix])


def export(page, name):
    with page.expect_download(timeout=30000) as ticket:
        info = page.evaluate(
            "async ([module, id]) => (await import(module)).exportBlock(id)",
            ["/" + MODULE.name, name],
        )
    download = ticket.value
    data = download.path().read_bytes()
    if download.suggested_filename != name + ".glb" or len(data) != info["bytes"]:
        raise ValueError(f"Unexpected download for {name}")
    print(name, info["footprints"], "footprints,", len(data), "bytes,", hashlib.sha256(data).hexdigest())
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="replace both compressed models")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--no-proxy-server"])
        page = browser.new_page(accept_downloads=True, service_workers="block")
        page.route("**/*", serve)
        page.goto("http://localhost/")
        models = {name: export(page, name) for name in ("village", "town")}
        browser.close()

    for name, data in models.items():
        target = SITE / "compare" / (name + ".bin")
        if args.write:
            target.write_bytes(gzip.compress(data, compresslevel=9, mtime=0))
        if gzip.decompress(target.read_bytes()) != data:
            raise SystemExit(f"{target.name} differs from rebuilt GLB")
        print("Wrote and checked" if args.write else "Checked", target.name)


if __name__ == "__main__":
    main()
