"""Offline structural GLB/STL round trip using Three.js and Chrome, with no stage or renderer."""
import json
import subprocess
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'work/v7/porcelain'
ORIGIN = 'https://porcelain.invalid/'
PAGE = '''<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">
<script type="importmap">{"imports":{"three":"/three/build/three.module.js",
"three/addons/":"/three/examples/jsm/"}}</script>'''
ASSETS = [
    'build/three.module.js', 'build/three.core.js', 'examples/jsm/loaders/GLTFLoader.js',
    'examples/jsm/exporters/GLTFExporter.js', 'examples/jsm/exporters/STLExporter.js',
    'examples/jsm/utils/SkeletonUtils.js', 'examples/jsm/utils/BufferGeometryUtils.js',
]

CHECK = r"""async ({shape, height, packed}) => {
  const T = await import('three');
  const {vessel} = await import('/vessel.js');
  const {glb, stl} = await import('/model-export.js');
  const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
  const assert = (condition, message) => {if (!condition) throw new Error(shape + ' ' + message)};
  const near = (a, b) => assert(Math.abs(a-b) < .00001, a + ' ≠ ' + b);
  const mark = 'NEVER_EXPORT_SAMPLE_9136';
  const width = 2048, pixels = 1024;
  const texture = (top, bottom) => {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = pixels;
    const g = c.getContext('2d');
    g.fillStyle = top;
    g.fillRect(0,0,width,pixels/2);
    g.fillStyle = bottom;
    g.fillRect(0,pixels/2,width,pixels/2);
    const t = new T.CanvasTexture(c);
    t.name = mark;
    t.userData = { mark };
    return t;
  };
  const print = texture('#bb6239', '#4577a2');
  print.colorSpace = T.SRGBColorSpace;
  const metal = texture('#0040dc', '#009320');
  const rough = packed ? metal : texture('#004000', '#009300');
  const env = texture('#000', '#fff');
  const surface = new T.MeshPhysicalMaterial({
    clearcoat:.87, clearcoatRoughness:.13, metalness:.95, roughness:.82, ior:1.46,
    map:print, metalnessMap:metal, roughnessMap:rough, envMap:env,
  });
  const lining = new T.MeshPhysicalMaterial({color:0xb6cac3, roughness:.3, clearcoat:.45});
  const notes = [0,2,3,5,4,2,1,3];
  const g = vessel(shape, notes);
  const mesh = new T.Mesh(g, [surface, lining]);
  const parent = new T.Group();
  parent.position.set(4,8,12);
  parent.scale.setScalar(3.2);
  parent.add(mesh);
  mesh.rotation.set(.41,.38,.21);
  mesh.position.set(-12,0,9);
  mesh.visible = false;
  mesh.add(new T.PerspectiveCamera(), new T.PointLight(), new T.Mesh(new T.BoxGeometry(), lining));
  for (const item of [g, mesh, parent, surface, lining, ...mesh.children]) {
    item.userData = { mark };
    item.name = mark;
  }
  g.setAttribute('privateData', new T.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  parent.updateMatrixWorld(true);
  const matrix = mesh.matrixWorld.clone();
  const t0 = performance.now();
  const pending = glb(mesh);
  // Simulate repainting the live stage while the asynchronous export finishes.
  print.image.getContext('2d').clearRect(0,0,width,pixels);
  const result = await pending;
  const glbMs = performance.now()-t0;
  assert(result.type === 'model/gltf-binary','type');
  const bytes = await result.arrayBuffer();
  const view = new DataView(bytes);
  const u32 = offset => view.getUint32(offset, true);
  assert(u32(0) === 0x46546c67 && u32(4) === 2 && u32(8) === bytes.byteLength, 'GLB header');
  const length = u32(12);
  assert(u32(16) === 0x4E4F534A && u32(24 + length) === 0x004E4942, 'GLB chunks');
  const raw = new TextDecoder().decode(new Uint8Array(bytes,20,length));
  const json = JSON.parse(raw);
  assert(!raw.includes(mark) && !raw.includes('privateData') && !raw.includes('"extras"'), 'metadata');
  assert(json.nodes.length===1 && json.meshes.length===1 && !json.cameras, 'only the vessel mesh');
  assert(!json.nodes[0].matrix && !json.nodes[0].translation && !json.nodes[0].scale, 'ignored stage transform');
  assert(json.buffers.length===1 && !json.buffers[0].uri, 'embedded buffer');
  assert(json.images.length===2 && json.images.every(i=>i.mimeType==='image/png' && i.bufferView!=null && !i.uri),
    'only base and metallic/roughness PNG images');
  const primitives = json.meshes[0].primitives;
  assert(primitives.length===2 && new Set(primitives.map(p=>p.material)).size===2, 'material groups');
  assert(json.extensionsUsed.includes('KHR_materials_clearcoat'), 'clearcoat');
  for (const [i, primitive] of primitives.entries()) {
    assert(Object.keys(primitive.attributes).sort().join('/')==='NORMAL/POSITION/TEXCOORD_0','attributes');
    assert(json.accessors[primitive.indices].count===g.groups[i].count, 'group index count');
    const pos = json.accessors[primitive.attributes.POSITION];
    near(pos.max[1],height); near(pos.min[1],0);
  }
  const decoded = await new GLTFLoader().parseAsync(bytes, '');
  const parts = [];
  decoded.scene.traverse(object => { if (object.isMesh) parts.push(object); });
  assert(parts.length === 2, 'loader parts');
  const outer = parts.find(p=>p.material.map);
  const inner = parts.find(p=>!p.material.map);
  assert(outer && inner, 'inner and outer');
  const m = outer.material;
  near(m.clearcoat,.87); near(m.clearcoatRoughness,.13); near(m.ior,1.46);
  near(m.metalness,.95); near(m.roughness,.82); near(inner.material.clearcoat,.45);
  assert(m.map.colorSpace===T.SRGBColorSpace && m.map.flipY===false, 'baseColor color space and orientation');
  assert(m.metalnessMap.colorSpace===T.NoColorSpace && m.roughnessMap.colorSpace===T.NoColorSpace, 'linear PBR');
  function pixel(map, y) {
    const c = document.createElement('canvas');
    c.width=16; c.height=16;
    const ctx = c.getContext('2d');
    assert(map.image.width === width && map.image.height === pixels, 'texture resolution');
    ctx.drawImage(map.image,0,0,16,16);
    return ctx.getImageData(4,y,1,1).data;
  }
  // GLTFLoader reads images with flipY=false. UV v=1 must sample the original top row.
  assert(pixel(m.map,15)[0] === 187 && pixel(m.map,0)[2] === 162, 'lip and bottom paint');
  assert(pixel(m.metalnessMap,15)[2] === 220 && pixel(m.metalnessMap,0)[2] === 32, 'gold mask blue');
  assert(pixel(m.roughnessMap,15)[1] === 64 && pixel(m.roughnessMap,0)[1] === 147, 'roughness green');
  const box = new T.Box3().setFromObject(decoded.scene);
  near(box.max.y,height); near(box.min.y,0);
  for (const key of ['position','normal','uv']) {
    const original = g.attributes[key].array;
    const roundTrip = outer.geometry.attributes[key].array;
    assert(roundTrip.length===original.length && roundTrip.every((x,i)=>x===original[i]), 'attribute changed '+key);
  }
  const binary = await stl(g);
  assert(binary.size===84+50*(g.index.count/3),'STL size');
  assert(mesh.parent===parent && mesh.matrixWorld.equals(matrix) && mesh.geometry===g && mesh.visible===false,
    'stage changed');
  assert(surface.map===print && surface.roughnessMap===rough && surface.metalnessMap===metal && surface.envMap===env,
    'material changed');
  assert(g.name===mark && surface.userData.mark===mark && print.name===mark,'source metadata changed');
  const unready = texture('#112233', '#778899');
  unready.image.width = 0;
  const broken = new T.Mesh(g, [new T.MeshPhysicalMaterial({map: unready}), lining]);
  let failed = false;
  try { await glb(broken); } catch (error) { failed = error.message.includes('尚未准备好'); }
  assert(failed, 'empty canvas should fail before export');
  window.files={glb:result,stl:binary};
  const timings=[];
  for (let i=0; i<36; i++) {
    const begin=performance.now();
    const next=vessel(shape, notes.map(n=>(n+i)%8));
    const elapsed=performance.now()-begin;
    if (i>=6) timings.push(elapsed);
    next.dispose();
  }
  timings.sort((a,b)=>a-b);
  return {
    shape, vertices:g.attributes.position.count, triangles:g.index.count/3, glb:result.size, stl:binary.size,
    images:json.images.length, packed, glbMs:+glbMs.toFixed(1),
    meshMedianMs:+((timings[14]+timings[15])/2).toFixed(2),
    meshP95Ms:+timings[28].toFixed(2),
  };
}"""


def javascript(filename):
    source = ROOT / 'lib' / 'porcelain' / filename
    return subprocess.check_output([
        'node', '--no-warnings', '--input-type=module', '-e',
        "import {stripTypeScriptTypes} from 'node:module'; import fs from 'node:fs';"
        "process.stdout.write(stripTypeScriptTypes(fs.readFileSync(process.argv[1],'utf8')));",
        str(source),
    ])


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    assets = {'/three/'+name: (ROOT / 'node_modules/three' / name).read_bytes() for name in ASSETS}
    assets['/vessel.js'] = javascript('vessel.ts')
    assets['/model-export.js'] = javascript('model-export.ts')
    errors, evidence = [], []

    def intercept(route):
        url = route.request.url
        path = urlsplit(url).path
        if url == ORIGIN:
            return route.fulfill(content_type='text/html; charset=utf-8', body=PAGE)
        if url.startswith(ORIGIN) and path in assets:
            return route.fulfill(content_type='text/javascript; charset=utf-8', body=assets[path])
        errors.append('unexpected resource: ' + url)
        return route.abort()

    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome', headless=True, args=['--no-proxy-server'])
        print('Chrome', browser.version)
        context = browser.new_context(accept_downloads=True, service_workers='block')
        context.route('**/*', intercept)
        page = context.new_page()
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
        page.goto(ORIGIN)
        for shape, height, packed in [('plum', .180, True), ('pear', .160, False), ('bowl', .100, True)]:
            result = page.evaluate(CHECK, {'shape': shape, 'height': height, 'packed': packed})
            for ext in ('glb', 'stl'):
                with page.expect_download() as saved:
                    page.evaluate("""ext => {
                      const link=document.createElement('a');
                      link.href=URL.createObjectURL(window.files[ext]);link.download='sample.'+ext;link.click();
                      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
                    }""", ext)
                target = OUT / (shape + '.' + ext)
                saved.value.save_as(target)
                assert target.stat().st_size == result[ext], (target, result)
            assert not errors, errors
            print('PASS', result, flush=True)
            evidence.append(result)
        (OUT / 'roundtrip.json').write_text(json.dumps({'chrome': browser.version, 'files': evidence},
            ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        context.close()
        browser.close()


if __name__ == '__main__':
    main()
