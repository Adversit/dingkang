"""Sample ESA WorldCover 2021 classes on the local road grid. See data/COVER.txt."""

import argparse
import base64
import io
import json
import math
import struct
import zlib
from hashlib import sha256
from pathlib import Path

import numpy as np
import requests
import tifffile


DATA = Path(__file__).resolve().parents[1] / "public/apps/xilizhuang-koutou/data"
URL = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N36E114_Map.tif"
BYTES = 104201679
ETAG = '"1546d9c35f1d47f5b37552d004affaec-13"'
BLOCKS_SHA256 = "a90a6b40a5bdb6820440dcdfa73ed8a88a55a8921027f2dbac2e5927f54592f8"
SIDE, STEP, WEST, NORTH = 1200, 10, -3900, -8400
CLASSES = {10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 100}


def fetch(session, start, stop):
    """Fetch a half-open range and refuse a full-object response or changed version."""
    headers = {"Range": f"bytes={start}-{stop-1}", "If-Match": ETAG, "Accept-Encoding": "identity"}
    with session.get(URL, headers=headers, stream=True, timeout=(15, 40)) as response:
        response.raise_for_status()
        if (response.status_code != 206 or response.headers.get("ETag") != ETAG
                or response.headers.get("Content-Range") != f"bytes {start}-{stop-1}/{BYTES}"):
            raise ValueError("WorldCover version or byte range changed. Check the source before rebuilding.")
        body = response.content
    if len(body) != stop - start:
        raise ValueError("Truncated WorldCover range")
    return body


def indices(page, origin):
    tags = page.geotiff_tags
    if (page.shape != (36000, 36000) or page.dtype != np.uint8 or page.samplesperpixel != 1
            or page.compression != 8 or page.predictor != 1 or not page.is_tiled
            or tags["GeographicTypeGeoKey"] != 4326 or tags["GTRasterTypeGeoKey"] != 1
            or tuple(tags["ModelTiepoint"]) != (0, 0, 0, 114, 39, 0)
            or tuple(tags["ModelPixelScale"][:2]) != (1 / 12000, 1 / 12000)):
        raise ValueError("Expected the full-resolution EPSG:4326 PixelIsArea DEFLATE class layer")
    dx, dy, _ = tags["ModelPixelScale"]
    _, _, _, left, top, _ = tags["ModelTiepoint"]
    # Inverse of scripts/build-xilizhuang-map.py project(), before its 0.1 m rounding.
    lon0, lat0 = origin
    centres = (np.arange(SIDE) + 0.5) * STEP
    lon = lon0 + (WEST + centres) / (111320 * math.cos(math.radians(lat0)))
    lat = lat0 - (NORTH + centres) / 111320
    cols = np.floor((lon - left) / dx).astype(int)
    rows = np.floor((top - lat) / dy).astype(int)
    if not (0 <= cols[0] <= cols[-1] < page.imagewidth and 0 <= rows[0] <= rows[-1] < page.imagelength):
        raise ValueError("Projection falls outside N36E114")
    return rows, cols


def sample(session, origin):
    # The first IFD and its offsets are in the header of this cloud-optimized TIFF.
    header = fetch(session, 0, 131072)
    with tifffile.TiffFile(io.BytesIO(header)) as tif:
        page = tif.pages[0]
        rows, cols = indices(page, origin)
        h, w = page.tilelength, page.tilewidth
        across = math.ceil(page.imagewidth / w)
        y0, y1 = rows[0] // h, rows[-1] // h + 1
        x0, x1 = cols[0] // w, cols[-1] // w + 1
        raw = np.empty(((y1 - y0) * h, (x1 - x0) * w), dtype=np.uint8)
        transferred = len(header)
        for y in range(y0, y1):
            first, last = y * across + x0, y * across + x1 - 1
            start = page.dataoffsets[first]
            stop = page.dataoffsets[last] + page.databytecounts[last]
            chunk = fetch(session, start, stop)
            transferred += len(chunk)
            for index in range(first, last + 1):
                offset = page.dataoffsets[index] - start
                # DEFLATE values are raw class codes, never apply the TIFF palette.
                values = zlib.decompress(chunk[offset:offset + page.databytecounts[index]])
                block = np.frombuffer(values, dtype=np.uint8).reshape(h, w)
                r, c = (y - y0) * h, (index - first) * w
                raw[r:r+h, c:c+w] = block
    print(f"Source columns {cols[0]}..{cols[-1]}, rows {rows[0]}..{rows[-1]}, fetched {transferred} bytes")
    if sha256(raw.tobytes()).hexdigest() != BLOCKS_SHA256:
        raise ValueError("The source blocks differ from the verified N36E114 window")
    print(f"Source blocks [{x0},{x1}) x [{y0},{y1}) SHA-256 {BLOCKS_SHA256}")
    grid = raw[np.ix_(rows - y0 * h, cols - x0 * w)]
    classes, counts = np.unique(grid, return_counts=True)
    if grid.shape != (SIDE, SIDE) or not set(classes).issubset(CLASSES):
        raise ValueError(f"Unexpected WorldCover shape or missing values: {grid.shape}, {classes}")
    print("Counts", dict(zip(classes.tolist(), counts.tolist())))
    print("Class grid SHA-256", sha256(grid.tobytes()).hexdigest())
    return grid


def encode(grid):
    """PNG with a single grayscale channel and filter 0 to preserve numeric samples."""
    def chunk(tag, body):
        return struct.pack(">I", len(body)) + tag + body + struct.pack(">I", zlib.crc32(tag + body))

    header = struct.pack(">IIBBBBB", SIDE, SIDE, 8, 0, 0, 0, 0)
    scanlines = b"".join(b"\0" + row.tobytes() for row in grid)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) +
            chunk(b"IDAT", zlib.compress(scanlines, 9)) + chunk(b"IEND", b""))


def verify_chrome(png, grid):
    from playwright.sync_api import sync_playwright

    with sync_playwright() as engine:
        browser = engine.chromium.launch(channel="chrome")
        page = browser.new_page()
        encoded = page.evaluate("""async ({src, side}) => {
            const image = new Image();
            image.src = src;
            await image.decode();
            if (image.naturalWidth !== side || image.naturalHeight !== side) throw Error('Invalid dimensions');
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = side;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(image, 0, 0);
            const {data} = ctx.getImageData(0, 0, side, side);
            const values = new Uint8Array(side * side);
            for (let i=0, j=0; i<data.length; i+=4, j++) {
                if (data[i]!==data[i+1] || data[i]!==data[i+2] || data[i+3]!==255) throw Error('RGB/A at ' + j);
                values[j] = data[i];
            }
            const rows = [];
            for (let j=0; j<values.length; j+=side) rows.push(String.fromCharCode(...values.subarray(j, j+side)));
            return btoa(rows.join(''));
        }""", {"src": "data:image/png;base64," + base64.b64encode(png).decode("ascii"), "side": SIDE})
        version = browser.version
        browser.close()
    values = base64.b64decode(encoded)
    if values != grid.tobytes():
        raise ValueError("Chrome changed a class value or pixel order")
    print(f"Chrome {version}: {len(values)} identical grayscale samples, opaque; SHA-256 {sha256(values).hexdigest()}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify the checked-in file instead of writing")
    parser.add_argument("--chrome", action="store_true", help="verify every RGB and alpha byte with Chrome/Playwright")
    args = parser.parse_args()
    origin = json.loads((DATA / "roads.json").read_text(encoding="utf-8"))["origin"]
    with requests.Session() as session:
        grid = sample(session, origin)
    path = DATA / "cover.png"
    png = encode(grid)
    if args.check and png != path.read_bytes():
        raise ValueError("The published file differs from the source reconstruction")
    if args.chrome:
        verify_chrome(png, grid)
    if not args.check:
        path.write_bytes(png)
    print(path.name, len(png), "bytes; SHA-256", sha256(png).hexdigest())


if __name__ == "__main__":
    main()
