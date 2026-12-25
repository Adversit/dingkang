"""Select and trim CC0 GLB packs already downloaded at the pinned Git revisions.

Pass the local directory containing tge-assets/ and quaternius-showcase/.
No executable content, external textures, model conversion or rendering required.
"""
import hashlib
import json
import struct
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "public/apps/xilizhuang-koutou/fair/models"
SOURCES = {
    "Kenney": ("Hidencod/tge-assets", "910146fb1a9e598f9eafd3bf0fa6ef8294d5f693", "packs"),
    "Quaternius": ("trebeljahr/quaternius-showcase", "e47a86cdc6a7c57ea8c8e515602953da2e24c50e", "public/glb"),
}
PACKS = {
    "Kenney": {
        "food-kit": ["cabbage", "pumpkin", "corn", "pear", "steamer"],
    },
    "Quaternius": {
        "animals_pack": ["ShibaInu", "Donkey"],
        "crops_pack": ["Flower_4", "Wheat_4", "Corn_4"],
        "nature_pack": ["Willow_1", "Bush_1", "CommonTree_3", "BirchTree_2", "PineTree_3"],
        "medieval_village_pack": ["Cart", "Crate", "MarketStand_2", "Bag_Open", "Well"],
    },
}


def prepare_animal(doc):
    """The two pinned animal rigs have Body and leg controllers as sibling subtrees."""
    nodes = doc["nodes"]
    skin, = doc["skins"]
    scene, = doc["scenes"]
    root, = scene["nodes"]
    armature, mesh = nodes[root]["children"]
    if (nodes[armature]["name"] != "AnimalArmature" or nodes[mesh].get("skin") != 0
            or nodes[root]["translation"] != [0, 0, 0] or nodes[root]["scale"] != [1, 1, 1]
            or nodes[root]["rotation"] != [0, 0, 0, 1]
            or any(c["target"]["node"] in (root, mesh) for a in doc["animations"] for c in a["channels"])):
        raise ValueError("The animal rig changed. Check skinning and animation targets.")
    skin["skeleton"] = armature
    nodes[root]["children"].remove(mesh)
    scene["nodes"].append(mesh)
    for key in ("translation", "rotation", "scale"):
        del nodes[mesh][key]


def used_clips(data, *, animal):
    """Re-index only the accessors and views referenced by these packs."""
    size, tag = struct.unpack_from("<I4s", data, 12)
    doc = json.loads(data[20:20+size])
    assert tag == b"JSON" and len(doc["buffers"]) == 1
    assert all("uri" not in image for image in doc.get("images", []))
    if not doc.get("animations"):
        return data
    if animal:
        prepare_animal(doc)
    binary = data[28+size:]
    doc["animations"] = [a for a in doc["animations"]
                         if a["name"].split("|")[-1].lower() in {"idle", "walk", "emote-yes", "eating"}]
    refs = []
    for mesh in doc["meshes"]:
        for part in mesh["primitives"]:
            assert "targets" not in part
            refs.append((part, "indices"))
            refs.extend((part["attributes"], a) for a in part["attributes"])
    for skin in doc["skins"]:
        refs.append((skin, "inverseBindMatrices"))
    for clip in doc["animations"]:
        for sampler in clip["samplers"]:
            refs.extend([(sampler, "input"), (sampler, "output")])
    indexes = sorted({obj[key] for obj, key in refs})
    remap = {index: i for i, index in enumerate(indexes)}
    for obj, key in refs:
        obj[key] = remap[obj[key]]
    doc["accessors"] = [doc["accessors"][i] for i in indexes]
    users = doc["accessors"] + doc.get("images", [])
    views, mapping, packed = [], {}, bytearray()
    for item in users:
        index = item["bufferView"]
        if index not in mapping:
            view = doc["bufferViews"][index]
            offset = view.get("byteOffset", 0)
            mapping[index] = len(views)
            views.append({**view, "byteOffset": len(packed)})
            packed.extend(binary[offset:offset+view["byteLength"]])
            packed.extend(bytes(-len(packed) % 4))
        item["bufferView"] = mapping[index]
    doc["bufferViews"] = views
    doc["buffers"][0]["byteLength"] = len(packed)
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    header = struct.pack("<4sIIII", b"glTF", 2, 28+len(text)+len(packed), len(text), 0x4e4f534a)
    return header + text + struct.pack("<II", len(packed), 0x004e4942) + packed


def main(cache):
    OUT.mkdir(parents=True, exist_ok=True)
    credits = ["3D models · CC0 1.0 Universal", "https://creativecommons.org/publicdomain/zero/1.0/",
               "The original GLB files are used with embedded materials. Unused animation clips are removed.",
               "Animal rigs use their common armature as skeleton root and scene-level skinned meshes.",
               "Layout, village architecture, hand-printed cloth and activities are original to this project."]
    total = original = 0
    for author, packs in PACKS.items():
        repo, revision, path = SOURCES[author]
        base = cache / repo.split("/")[-1] / path
        credits.extend(["", author, f"https://github.com/{repo}/tree/{revision}/{path}"])
        for pack, names in packs.items():
            for name in names:
                src = f"{pack}/{name}.glb"
                data = (base / src).read_bytes()
                packed = used_clips(data, animal=pack == "animals_pack")
                (OUT / (name+".glb")).write_bytes(packed)
                original += len(data)
                total += len(packed)
                credits.append(f"{src}  SHA256 {hashlib.sha256(packed).hexdigest()}")
    (OUT / "SOURCES.txt").write_text("\n".join(credits)+"\n", encoding="utf-8", newline="\n")
    print(f"{original} bytes of source models -> {total} bytes")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
