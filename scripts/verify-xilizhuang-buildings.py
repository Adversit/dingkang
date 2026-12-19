"""Browser smoke test for the isolated building layer using the app's real import map and data."""
import argparse
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'work/v7/geo-t62/screens'
APP = '/apps/xilizhuang-koutou/'
PAGE = """<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,">
<style>body{margin:0}canvas{display:block}</style></head><body></body></html>"""

# Use the same XKT1 triangles as the live terrain with an isolated neutral ground material.
SCENE = """async includeExtra => {
  const T = await import('three');
  const {createBuildings} = await import('./fair/geo-buildings.mjs');
  const {origin, buildings} = await (await fetch('./data/footprints.json')).json();
  if (includeExtra) buildings.push(...(await (await fetch('./data/footprints-extra.json')).json()).buildings);
  const {decodeTerrain} = await import('./fair/geo-data.mjs');
  const source = await (await fetch('./data/terrain.bin')).arrayBuffer();
  const {groundAt} = decodeTerrain(source, origin);
  const step = new DataView(source).getUint16(12, true);
  const renderer = new T.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
  document.body.appendChild(renderer.domElement);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene();
  scene.background = new T.Color('#e4e0c1');
  const sky = new T.HemisphereLight(0xfff8ed,0xf3cba5,1.94);
  const sun = new T.DirectionalLight(0xffdfa9,2.2);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1536,1536);
  sun.shadow.normalBias=.08;
  sun.shadow.bias=-.00008;
  scene.add(sun,sun.target,sky);
  const start=performance.now();
  const group=createBuildings(buildings,groundAt);
  const buildMs=performance.now()-start;
  scene.add(group);
  const meshCount=group.children.length;
  const materials=new Set(group.children.map(o=>o.material));
  const textures=new Set([...materials].map(m=>m.map).filter(Boolean));
  const camera=new T.PerspectiveCamera(34,1,.35,9000);
  const land=new T.Mesh(new T.BufferGeometry(),new T.MeshLambertMaterial({color:0xb8ba85}));
  land.receiveShadow=true;
  scene.add(land);
  window.draw = ({x,z,distance,angle=.39,pitch=.58,night=false}) => {
    const points=[],index=[];
    const n=60, sx=Math.round(x/step)*step, sz=Math.round(z/step)*step;
    for (let i=-n;i<=n;i++) for(let j=-n;j<=n;j++){
      const a = sx+j*step, b = sz+i*step;
      const k=points.length/3;
      points.push(a,groundAt(a,b),b);
      if(i<n&&j<n)index.push(k,k+2*n+1,k+1,k+2*n+1,k+2*n+2,k+1);
    }
    land.geometry.dispose();
    const geometry=land.geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const focus=new T.Vector3(x,groundAt(x,z)+3,z);
    renderer.setSize(innerWidth,innerHeight);
    camera.aspect=innerWidth/innerHeight;
    camera.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch))
      .multiplyScalar(distance).add(focus);
    camera.lookAt(focus);camera.updateProjectionMatrix();
    sky.intensity=night?.88:1.94;
    sky.color.setHex(night?0x94caff:0xfff8ed);
    sun.intensity=night?1.12:2.2;
    sun.color.setHex(night?0xd3e3ff:0xffdfa9);
    sun.position.copy(focus).add(new T.Vector3(-.73,1,-.68).multiplyScalar(distance));
    sun.target.position.copy(focus);
    Object.assign(sun.shadow.camera,{left:-distance,right:distance,top:distance,bottom:-distance,near:.3,far:distance*4});
    sun.shadow.camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,gl:renderer.getContext().getError()};
  };
  window.cleanup = () => {
    for(const o of group.children)o.geometry.dispose();
    for(const item of [...textures,...materials,land.material,land.geometry])item.dispose();
    sun.shadow.dispose();renderer.dispose();
  };
  return {revision:T.REVISION,meshCount,materials:materials.size,textures:textures.size,buildMs,
    review:group.userData.review,counts:group.userData.buildings,triangles:group.children.reduce((sum,m)=>sum+m.geometry.attributes.position.count/3,0)};
}"""

SHOTS = [
    ('village', 1300, 820, dict(x=514, z=-210, distance=202, angle=.19, pitch=.79)),
    ('town', 1300, 820, dict(x=4044, z=-1090, distance=234, angle=.34, pitch=.73)),
    ('gable', 1300, 820, dict(x=-6, z=-20, distance=49, angle=.36, pitch=.45)),
    ('stone', 990, 600, dict(x=26, z=-13, distance=52, angle=.33, pitch=.6)),
    ('slope', 990, 600, dict(x=4114, z=-2249, distance=95, angle=-.39, pitch=.44)),
    ('mobile', 390, 844, dict(x=4018, z=-902, distance=174, angle=.31, pitch=.87)),
    ('dark', 390, 844, dict(x=4018, z=-902, distance=174, angle=.31, pitch=.87, night=True)),
]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('origin', nargs='?', default='http://127.0.0.1:5173')
    parser.add_argument('--supplement', action='store_true', help='Include Overture and verify both layers together')
    parser.add_argument('--shot', choices=[s[0] for s in SHOTS])
    args = parser.parse_args()
    if urlsplit(args.origin).hostname not in ('127.0.0.1', 'localhost'):
        parser.error('A local preview origin is required')
    url = args.origin.rstrip('/') + APP
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        try:
            ctx = browser.new_context(viewport={'width':1300, 'height':820}, service_workers='block')
            response = ctx.request.get(url+'index.html')
            assert response.ok
            importmap = re.search(r'<script type="importmap">.*?</script>', response.text(), re.S).group()
            virtual = url+'__building_check__.html'
            errors = []

            def guard(route):
                req = route.request
                if req.url == virtual:
                    route.fulfill(content_type='text/html',body=PAGE.replace('</head>',importmap+'</head>'))
                elif req.url.startswith(args.origin.rstrip('/')+'/apps/') and req.method == 'GET':
                    route.continue_()
                else:
                    errors.append(req.url)
                    route.abort()

            ctx.route('**/*', guard)
            page = ctx.new_page()
            page.on('pageerror', lambda e:errors.append(str(e)))
            page.on('console', lambda e:errors.append(e.text) if e.type == 'error' else None)
            page.goto(virtual)
            meta = page.evaluate(SCENE, args.supplement)
            added = 1120 if args.supplement else 0
            prefix = 'extra-' if args.supplement else ''
            print('Chrome',browser.version,json.dumps(meta),flush=True)
            assert meta['revision']=='186'
            assert meta['meshCount']<=24 and meta['materials']<=3 and meta['textures']<=2 and meta['triangles']<=120000
            assert meta['counts']['low']==292 and sum(meta['counts'].values())==2963 + added
            assert meta['review']=={'water':25,'road':11,'thin':256,'missing':0,'schematic':added}
            for key,w,h,props in SHOTS:
                if args.shot and key != args.shot:
                    continue
                page.set_viewport_size({'width':w,'height':h})
                report=page.evaluate('(opts) => window.draw(opts)', props)
                print(key,report,flush=True)
                assert 1<report['calls']<=25 and report['gl']==0
                page.screenshot(path=OUT/(prefix+key+'.png'),animations='disabled')
            page.evaluate('window.cleanup()')
            assert not errors, errors
        finally:
            browser.close()


if __name__=='__main__':
    main()
