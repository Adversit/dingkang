import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import * as T from '../public/apps/yourwar-battle-forge/assets/vendor/three.module.js';
import {createWorld} from '../public/apps/xilizhuang-koutou/world.mjs';
import {decodeTerrain,journey} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';
import {
  landmarkApproach,landmarkMetres,makeLandmarks,
} from '../public/apps/xilizhuang-koutou/corridor/landmarks.mjs';

const read = file => readFileSync(new URL('../public/apps/xilizhuang-koutou/data/'+file,import.meta.url));
const world = createWorld(JSON.parse(read('roads.json')));
const path = journey(world);
const {groundAt} = decodeTerrain(new Uint8Array(read('terrain.bin')).buffer,world.data.origin);

// Node checks the actual Three.js meshes. The glyphs and shadow paint are
// inspected in Chrome. Here only record what text would be drawn.
function setup(t, length = path.length) {
  const labels = [];
  const noOp = () => {};
  const ctx = {
    save:noOp,restore:noOp,fillRect:noOp,strokeRect:noOp,translate:noOp,scale:noOp,
    beginPath:noOp,moveTo:noOp,lineTo:noOp,bezierCurveTo:noOp,stroke:noOp,clearRect:noOp,
    setTransform:noOp,createRadialGradient:() => ({addColorStop:noOp}),
    fillText:text => labels.push(text),
  };
  const original = globalThis.document;
  globalThis.document = {createElement(name) {
    assert.equal(name,'canvas');
    return {getContext:() => ctx};
  }};
  t.after(() => {
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  });
  const scene = new T.Scene();
  const gates = makeLandmarks(T,scene,{path:{length,locate:path.locate}},groundAt);
  t.after(gates.dispose);
  function frame(progress, option = {}) {
    const visible = gates.frame({airborne:true,seconds:progress/94,progress,...option});
    assert.equal(!!scene.children[0]?.visible,visible);
    return visible;
  }
  return {frame,scene,labels,dispose:gates.dispose};
}

test('gate camera eases in and out continuously along the entire road',() => {
  assert.deepEqual(landmarkMetres,[82,1954,3396,5310]);
  assert.ok(landmarkMetres.at(-1) < path.length);
  for (const m of landmarkMetres) {
    for (const d of [-75,-50,-1,0,14]) assert.equal(landmarkApproach(m+d),1);
    for (const d of [-310,135]) assert.equal(landmarkApproach(m+d),0);
  }
  for (let i = 0; i <= Math.ceil(path.length); i++) {
    const weight = landmarkApproach(i);
    assert.ok(weight >= 0 && weight <= 1);
    assert.ok(Math.abs(landmarkApproach(i+1)-weight) < .013);
  }
});

test('no gate generation on the tabletop, a distant road or a short path',t => {
  const {frame,labels,scene} = setup(t,81);
  assert.equal(frame(0),false);
  assert.equal(frame(0,{airborne:false}),false);
  assert.equal(scene.children.length,0);
  assert.deepEqual(labels,[]);
});

test('ornaments are attached to the terrain and buildings stay clear of every post',t => {
  const {frame,scene,labels} = setup(t);
  const roofs = ['footprints.json','footprints-extra.json'].flatMap(file => JSON.parse(read(file)).buildings);
  for (const m of landmarkMetres) {
    assert.ok(frame(m));
    const root = scene.children[0];
    root.updateMatrixWorld();
    const {x,z,heading} = path.locate(m);
    const front = new T.Vector3(0,0,1).applyQuaternion(root.quaternion);
    assert.ok(Math.abs(front.x + Math.sin(heading)) < 1e-8 && Math.abs(front.z + Math.cos(heading)) < 1e-8);
    assert.deepEqual(root.position.toArray(),[x,groundAt(x,z),z]);
    const body = root.children[0];
    const vertices = body.geometry.attributes.position;
    for (const u of [-21,-9,9,21]) {
      const base = root.localToWorld(new T.Vector3(u,0,0));
      const foot = groundAt(base.x,base.z)-root.position.y;
      // The square plinth passes under ground, with its first step 64 cm above it.
      const corners = [];
      for (let i = 0; i < vertices.count; i++) {
        if (Math.abs(Math.abs(vertices.getX(i)-u)-2.29) < .001 &&
            Math.abs(Math.abs(vertices.getZ(i))-2.29) < .001) corners.push(vertices.getY(i));
      }
      assert.ok(Math.min(...corners) < foot);
      assert.ok(Math.abs(Math.max(...corners)-foot-.64) < .001);
      const p = new T.Vector2(base.x,base.z);
      const point = new T.Vector3(base.x,0,base.z), near = new T.Vector3();
      for (const {points} of roofs) {
        if (!points.some(([a,b]) => Math.abs(a-p.x)<80 && Math.abs(b-p.y)<80)) continue;
        for (let i = 0; i < points.length; i++) {
          const [a,b] = points[i], [c,d] = points[(i+1)%points.length];
          const edge = new T.Line3(new T.Vector3(a,0,b),new T.Vector3(c,0,d));
          edge.closestPointToPoint(point,true,near);
          assert.ok(point.distanceTo(near)>7);
        }
      }
    }
    // A vehicle-sized opening down the actual centreline stays clear.
    for (const u of [-4,0,4]) {
      const ray = new T.Raycaster(root.localToWorld(new T.Vector3(u,5,9)),front.clone().negate(),0,18);
      assert.deepEqual(ray.intersectObject(body),[]);
    }
  }
  assert.deepEqual(labels,['启程','山风','枣香','归乡']);
});

test('scrubbing reuses one gate and one pair of lamps, with no clock of its own', t => {
  const {frame,scene,labels} = setup(t);
  assert.equal(frame(82,{airborne:false}),false);
  assert.equal(frame(1050),false);
  assert.equal(scene.children.length,0);
  assert.ok(frame(82,{seconds:0}));
  const [root] = scene.children;
  const original = root.children[0].geometry.attributes.position.array.slice();
  const lamps = root.children.slice(-2);
  const pose = () => lamps.map(lamp => lamp.quaternion.toArray());
  const still = pose();
  assert.ok(frame(83,{seconds:0}));
  assert.deepEqual(pose(),still);
  assert.ok(frame(83,{seconds:1}));
  assert.notDeepEqual(pose(),still);
  assert.equal(frame(83,{airborne:false}),false);
  assert.equal(frame(928),false);
  assert.ok(frame(5310));
  assert.ok(frame(3396));
  assert.ok(frame(82,{seconds:0}));
  assert.deepEqual(pose(),still);
  assert.deepEqual(root.children[0].geometry.attributes.position.array,original);
  assert.deepEqual(labels,['启程','归乡','枣香','启程']);
  assert.equal(scene.children.length,1);
  assert.equal(scene.children[0],root);
});

test('a previous ring takes precedence and the next landmark fades up only after it',t => {
  const {frame,scene} = setup(t);
  const m = landmarkMetres[1], previous = m-123;
  const game = {gates:[{m:previous-180},{m:previous},{m:m+115}],score:40};
  const before = structuredClone(game);
  assert.equal(frame(previous-20,{game}),false);
  assert.equal(frame(previous,{game}),false);
  const opacities = [8,25,55].map(step => {
    assert.ok(frame(previous+step,{game}));
    return scene.children[0].children[0].material.opacity;
  });
  assert.ok(opacities[0] > 0 && opacities[0] < opacities[1] && opacities[1] < opacities[2]);
  assert.equal(opacities[2],1);
  assert.equal(frame(m+84,{game}),false);
  assert.deepEqual(game,before);
});

test('four landmarks share a bounded geometry budget and release each object exactly once', t => {
  const {frame,scene,dispose} = setup(t);
  for (const metres of landmarkMetres) assert.ok(frame(metres));
  const glow = scene.children[0].children.find(c => c.isPoints);
  assert.equal(glow.visible,false);
  assert.ok(frame(5310,{evening:true}));
  assert.equal(glow.visible,true);
  assert.ok(glow.material.opacity>0 && glow.material.opacity<1);
  const disposed = new Map();
  let calls = 0, triangles = 0;
  scene.traverse(node => {
    if (!node.isMesh && !node.isPoints) return;
    calls++;
    const geo = node.geometry;
    const count = geo.index?.count ?? geo.attributes.position.count;
    if (node.isMesh) triangles += count/3;
    for (const attr of Object.values(geo.attributes)) assert.ok(attr.array.every(Number.isFinite));
    for (const item of [geo,node.material,node.material.map]) if (item && !disposed.has(item)) {
      disposed.set(item,0);
      item.addEventListener('dispose',()=>disposed.set(item,disposed.get(item)+1));
    }
  });
  t.diagnostic(calls+' draws, '+triangles+' triangles and '+disposed.size+' disposable resources');
  assert.ok(calls <= 6);
  assert.ok(triangles < 24000);
  const other = new T.Group();
  scene.add(other);
  dispose();
  dispose();
  assert.deepEqual(scene.children,[other]);
  assert.ok([...disposed.values()].every(n => n===1));
});
