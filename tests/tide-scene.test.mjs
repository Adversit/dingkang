import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import ts from 'typescript';
import * as ocean from '../lib/hub/tide-ocean.ts';
import * as anatomy from '../lib/hub/tide-whale.ts';
import * as water from '../lib/hub/tide-spray.ts';
import * as timeline from '../lib/hub/tide-timeline.ts';

// Keep the real geometry, transforms and perspective projection. Only the GPU is absent.
test('the crest frames the whole whale after resizing, then releases the scene', () => {
  let scene, camera, canvas;
  class Renderer {
    domElement = { remove: () => { canvas = null; } };
    setPixelRatio() {}
    setSize() {}
    render(world, view) {
      scene = world;
      camera = view;
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
    }
    dispose() {}
  }
  const source = readFileSync(new URL('../lib/hub/tide-scene.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const modules = {
    three: { ...THREE, WebGLRenderer: Renderer },
    'three/examples/jsm/utils/BufferGeometryUtils.js': { mergeGeometries },
    './tide-timeline': timeline,
    './tide-ocean': ocean,
    './tide-whale': anatomy,
    './tide-spray': water,
  };
  const exports = {};
  runInNewContext(outputText, { exports, require: id => modules[id], devicePixelRatio: 2 });
  const mount = {
    ownerDocument: {createElement: () => ({getContext: () => null})},
    clientWidth: 1280, clientHeight: 720, appendChild: el => { canvas = el; },
  };
  assert.throws(() => exports.buildTideScene(mount), /WebGL 2/);
  assert.equal(canvas, undefined);
  mount.ownerDocument.createElement = () => ({getContext: type => type === 'webgl2' ? {} : null});
  const show = exports.buildTideScene(mount);
  assert.ok(canvas);
  show.render(12, 0);
  const whale = scene.children.find(object => object.morphTargetInfluences?.length);
  assert.equal(whale.visible, false);
  show.render(timeline.openingHour, 0);
  assert.equal(whale.visible, true);
  const fins = whale.children.filter(object => object.name === 'pectoral-fin');
  assert.equal(fins.length, 2);
  const atmosphere = scene.children.find(object => object.material?.fragmentShader === ocean.skyFragment);
  const oceanSurface = scene.children.find(object => object.material?.fragmentShader === ocean.oceanFragment);
  const droplets = scene.children.find(object => object.isPoints && object.material.uniforms.whale);
  function sample(hour) {
    show.render(hour, 0);
    assert.deepEqual(droplets.material.uniforms.flukes.value.toArray(), whale.morphTargetInfluences);
    assert.deepEqual(droplets.material.uniforms.orientation.value.elements,
      new THREE.Matrix4().makeRotationFromQuaternion(whale.quaternion).elements);
    return {
      tail: [...whale.morphTargetInfluences],
      left: fins[0].quaternion.toArray(), right: fins[1].quaternion.toArray(),
      light: atmosphere.material.uniforms.bottom.value.getHex(),
      sea: oceanSurface.material.uniforms.deep.value.getHex(),
      origin: droplets.material.uniforms.whale.value.toArray(),
      tide: oceanSurface.position.y,
    };
  }
  const opening = sample(timeline.openingHour);
  const crest = sample(timeline.crestHour);
  assert.notDeepEqual(opening.tail, crest.tail);
  assert.notDeepEqual(opening.left, crest.left);
  assert.notDeepEqual(opening.right, crest.right);
  assert.deepEqual(crest.origin, whale.position.toArray());
  assert.equal(crest.light, ocean.seaPalette[0][1]);
  assert.equal(crest.sea, ocean.seaPalette[0][2]);
  assert.notEqual(opening.light, crest.light);
  assert.equal(droplets.visible, true);
  show.render(12, 0);
  assert.equal(droplets.visible, false);
  assert.deepEqual(sample(timeline.openingHour), opening);
  assert.deepEqual(sample(timeline.crestHour), crest);
  const vertex = new THREE.Vector3();
  for (const [width, height] of [[1280, 720], [345, 300]]) {
    mount.clientWidth = width;
    mount.clientHeight = height;
    show.resize();
    for (const hour of [timeline.openingHour, timeline.crestHour, 0]) {
      show.render(hour, 0);
      assert.equal(camera.aspect, width / height);
      assert.equal(whale.visible, true);
      const bounds = new THREE.Box3();
      for (const mesh of [whale, ...fins]) {
        for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
          mesh.getVertexPosition(i, vertex);
          bounds.expandByPoint(vertex.applyMatrix4(mesh.matrixWorld).project(camera));
        }
      }
      assert.ok(new THREE.Box3(new THREE.Vector3(-1,-1,-1), new THREE.Vector3(1,1,1)).containsBox(bounds),
        `clipped at hour ${hour} in ${width}x${height}: ${JSON.stringify(bounds)}`);
      assert.ok(bounds.max.x - bounds.min.x > .35, 'whale occupies at least 17.5% of frame width');
    }
  }
  const resources = new Set();
  scene.traverse(object => {
    if (object.isInstancedMesh) resources.add(object);
    if (object.geometry) resources.add(object.geometry);
    if (object.material) resources.add(object.material);
  });
  for (const resource of resources) resource.addEventListener('dispose', () => resources.delete(resource));
  show.dispose();
  assert.equal(resources.size, 0);
  assert.equal(canvas, null);
});
