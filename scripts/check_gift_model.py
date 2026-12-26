"""Read the actual package file independently of Three.js, including its clip and both prints."""
from io import BytesIO
import json
from math import dist, isclose, isfinite, sqrt
from pathlib import Path
import struct
from PIL import Image


def inspect_model(path: Path, corners=None):
    data = path.read_bytes()
    magic, version, size, length, kind = struct.unpack_from('<4sIII4s', data)
    assert (magic, version, size, kind) == (b'glTF', 2, len(data), b'JSON')
    meta = json.loads(data[20:20+length])
    assert meta['asset']['version'] == '2.0'
    assert all(mark not in data for mark in (b'not-in-draft', b'discard-this-metadata'))
    assert all('uri' not in obj for obj in meta['buffers'] + meta['images'])
    raw_length, kind = struct.unpack_from('<I4s', data, 20+length)
    raw = memoryview(data)[28+length:]
    assert kind == b'BIN\0' and raw_length == len(raw)
    assert len(meta['buffers']) == 1 and 0 <= raw_length-meta['buffers'][0]['byteLength'] <= 3

    def view(i):
        v = meta['bufferViews'][i]
        start = v.get('byteOffset', 0)
        assert v['buffer'] == 0 and start+v['byteLength'] <= raw_length
        return raw[start:start+v['byteLength']]

    def values(i):
        a = meta['accessors'][i]
        assert a['componentType'] == 5126
        fmt = struct.Struct('<'+{'SCALAR':'f', 'VEC3':'fff', 'VEC4':'ffff'}[a['type']])
        step = meta['bufferViews'][a['bufferView']].get('byteStride', fmt.size)
        buf = view(a['bufferView'])
        for j in range(a['count']):
            point = fmt.unpack_from(buf, a.get('byteOffset', 0)+step*j)
            assert all(isfinite(n) for n in point)
            yield point

    nodes = meta['nodes']
    objects = {obj['name']: obj for obj in nodes}
    root, = meta['scenes'][meta['scene']]['nodes']
    assert nodes[root]['scale'] == [.1]*3
    assert {nodes[k]['name'] for k in nodes[root]['children']} == {'Tray', 'Lid'}
    assert objects['Cover_art'] in [nodes[k] for k in objects['Lid']['children']]
    assert objects['Nameplate'] in [nodes[k] for k in objects['Tray']['children']]
    normals = 0
    for mesh in meta['meshes']:
        for part in mesh['primitives']:
            attr = part['attributes']
            assert meta['accessors'][attr['POSITION']]['count'] == meta['accessors'][attr['NORMAL']]['count']
            for vector in values(attr['NORMAL']):
                assert isclose(sum(x*x for x in vector), 1, abs_tol=1e-5), (mesh.get('name'), vector)
                normals += 1
    assert normals > 10000
    result = {'bytes': len(data), 'meshes': len(meta['meshes']), 'normals': normals}
    assert len(meta['images']) == 2
    for name, shape in [('Cover_art', (1024, 1024)), ('Nameplate', (1024, 128))]:
        draw, = meta['meshes'][objects[name]['mesh']]['primitives']
        texture = meta['materials'][draw['material']]['pbrMetallicRoughness']['baseColorTexture']['index']
        image = meta['images'][meta['textures'][texture]['source']]
        with Image.open(BytesIO(view(image['bufferView']))) as art:
            assert art.format == 'PNG' and art.size == shape
            art.load()
            art.save(path.with_name(path.stem+'-'+name+'.png'))
            result[name] = art.size
            if name == 'Cover_art' and corners:
                result['corners'] = corners(art)

    animation, = meta['animations']
    assert animation['name'] == 'Unwrap'
    paths = {}
    for channel in animation['channels']:
        assert nodes[channel['target']['node']]['name'] == 'Lid'
        sampler = animation['samplers'][channel['sampler']]
        assert sampler['interpolation'] == 'LINEAR'
        time = [t for (t,) in values(sampler['input'])]
        track = list(values(sampler['output']))
        assert len(track) == len(time) == 96 and time[0] == 0 and time[-1] == 8
        assert all(a < b for a, b in zip(time, time[1:]))
        assert all(abs(t*30-round(t*30)) < .0001 for t in time)
        paths[channel['target']['path']] = {round(t*30):v for t, v in zip(time, track)}
    shifts, spins = paths['translation'], paths['rotation']
    assert shifts.keys() == spins.keys() == {0, *range(57, 151), 240}
    assert dist(shifts[0], (0, .519, 0)) < 1e-5 and shifts[0] == shifts[57]
    assert shifts[101][1] > 1.88 and shifts[101][2] < -.4
    assert dist(shifts[240], (.42, 1.147, -1.75)) < 1e-5 and shifts[150] == shifts[240]
    assert spins[0] == (0, 0, 0, 1) and spins[240][0] > .62
    assert all(abs(sqrt(sum(n*n for n in v))-1) < 1e-5 for v in spins.values())
    for track in paths.values():
        assert all(dist(a, b) < .08 for a, b in zip(track.values(), list(track.values())[1:]))
    result['animation'] = {'duration': time[-1], 'keyframes': len(time), 'channels': list(paths)}
    return result
