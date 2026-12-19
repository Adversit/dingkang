"""Resample the public Copernicus GLO-30 DSM to the XKT1 local terrain grid."""

import argparse
import json
import math
import struct
import urllib.request
import zlib
from hashlib import sha256
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public/apps/xilizhuang-koutou/data"
URL = "https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N38_00_E114_00_DEM/Copernicus_DSM_COG_10_N38_00_E114_00_DEM.tif"
HEADER_SHA = "6d0837d0fef58ee8a2c31b07469825ea21dc2f01dd0a65fedfa0d482c441598c"
BLOCK_SHA = "4068285ee71f68912a28b1bd68c3201d70c8feeb04f354431fbeaacdb1f11093"
BLOCK, EDGE = 5, 1024
WEST, NORTH, SIDE, STEP, SCALE = -3900, -8400, 401, 30, 10
HEADER = struct.Struct("<4shhHHHHII")


def source_part(directory, name, offset, length, checksum):
    if directory is None:
        span = f"{offset}-{offset + length - 1}"
        request = urllib.request.Request(URL, headers={"Range": "bytes=" + span, "Accept-Encoding": "identity"})
        with urllib.request.urlopen(request, timeout=45) as response:
            if response.status != 206 or not response.headers.get("Content-Range", "").startswith(f"bytes {span}/"):
                raise ValueError("Unexpected Copernicus byte range")
            payload = response.read(length + 1)
    else:
        payload = (directory / name).read_bytes()
    if len(payload) != length or sha256(payload).hexdigest() != checksum:
        raise ValueError(f"Unexpected size or SHA-256 for {name}. Verify the original DEM revision.")
    return payload


def block_location(header):
    """Read the base TIFF IFD, including the geographic point convention and native tile index."""
    if header[:4] != b"II*\0":
        raise ValueError("Expected a little-endian TIFF")
    ifd = struct.unpack_from("<I", header, 4)[0]
    entries = struct.unpack_from("<H", header, ifd)[0]
    tags = {}
    for i in range(entries):
        tag, fmt, count, position = struct.unpack_from("<HHII", header, ifd + 2 + 12 * i)
        if fmt in (3, 4) and count == 1:
            tags[tag] = position
        elif tag in (324, 325, 33550, 33922, 34735):
            code = {3: "H", 4: "I", 12: "d"}[fmt]
            tags[tag] = struct.unpack_from(f"<{count}{code}", header, position)
    # 317=3 is the floating-point predictor, 339=3 is IEEE floating point.
    expected = {256: 3600, 257: 3600, 258: 32, 259: 8, 277: 1, 317: 3, 322: EDGE, 323: EDGE, 339: 3,
                33550: (1 / 3600, 1 / 3600, 0), 33922: (0, 0, 0, 114, 39, 0)}
    directory = tags[34735]
    keys = {directory[i:i+4] for i in range(4, len(directory), 4)}
    if (any(tags.get(tag) != value for tag, value in expected.items())
            or not {(1025, 0, 1, 2), (2048, 0, 1, 4326)} <= keys):
        raise ValueError("Unexpected Copernicus grid, encoding or point reference")
    return tags[324][BLOCK], tags[325][BLOCK]


def decode(payload):
    """Undo TIFF Predictor 3 once per row, then interleave its four big-endian byte planes."""
    raw = bytearray(zlib.decompress(payload))
    stride = EDGE * 4
    if len(raw) != EDGE * stride:
        raise ValueError("The elevation tile is incomplete")
    rows = []
    interleaved = bytearray(stride)
    for start in range(0, len(raw), stride):
        for i in range(start + 1, start + stride):
            raw[i] = (raw[i] + raw[i - 1]) & 255
        for plane in range(4):
            offset = start + EDGE * plane
            interleaved[plane::4] = raw[offset:offset + EDGE]
        rows.append(struct.unpack(">1024f", interleaved))
    return rows


def neighbours(position):
    lower = math.floor(position)
    if not 0 <= lower < EDGE - 1:
        raise ValueError("Target falls outside the verified DEM tile")
    return lower, position - lower


def resample(source, origin):
    lon, lat = origin
    # RasterPixelIsPoint, no pixel-centre adjustment. Tile 5 starts at column and row 1024.
    sx = 111320 * math.cos(math.radians(lat))
    columns = [neighbours((lon + (WEST + i * STEP) / sx - 114) * 3600 - EDGE) for i in range(SIDE)]
    rows = [neighbours((39 - lat + (NORTH + i * STEP) / 111320) * 3600 - EDGE) for i in range(SIDE)]
    header = HEADER.pack(b"XKT1", WEST, NORTH, SIDE, SIDE, STEP, SCALE, round(lon * 1e7), round(lat * 1e7))
    heights = []
    for r, dy in rows:
        top, bottom = source[r:r+2]
        for c, dx in columns:
            a = top[c] * (1 - dx) + top[c + 1] * dx
            b = bottom[c] * (1 - dx) + bottom[c + 1] * dx
            metres = a * (1 - dy) + b * dy
            if not 0 <= metres <= 65535 / SCALE:
                raise ValueError("Missing or out-of-range height")
            heights.append(math.floor(metres * SCALE + 0.5))
    print(f"Elevation {min(heights)/SCALE}..{max(heights)/SCALE} m EGM2008")
    return header + struct.pack(f"<{SIDE * SIDE}H", *heights)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--directory", type=Path, default=ROOT / "work/v7/geo", help="height-first and height-5")
    source.add_argument("--fetch", action="store_true", help="read the same two ranges from the public COG")
    parser.add_argument("--check", action="store_true", help="compare the published file without writing")
    args = parser.parse_args()
    folder = None if args.fetch else args.directory
    header = source_part(folder, "height-first", 0, 8192, HEADER_SHA)
    offset, count = block_location(header)
    print(f"Tile {BLOCK}, bytes {offset}..{offset + count - 1}")
    values = decode(source_part(folder, "height-5", offset, count, BLOCK_SHA))
    origin = json.loads((DATA / "roads.json").read_text(encoding="utf-8"))["origin"]
    binary = resample(values, origin)
    destination = DATA / "terrain.bin"
    if args.check:
        if binary != destination.read_bytes():
            raise ValueError("Published terrain differs from reconstructed heights")
    else:
        destination.write_bytes(binary)
    print(destination.name, len(binary), "bytes; SHA-256", sha256(binary).hexdigest())


if __name__ == "__main__":
    main()
