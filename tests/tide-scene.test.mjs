import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import ts from 'typescript';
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
  };
  const exports = {};
  runInNewContext(outputText, { exports, require: id => modules[id], devicePixelRatio: 2 });
  const mount = { clientWidth: 1280, clientHeight: 720, appendChild: el => { canvas = el; } };
  const show = exports.buildTideScene(mount);
  assert.ok(canvas);
  show.render(12, 0);
  const whale = scene.children.find(object => object.morphTargetInfluences?.length);
  assert.equal(whale.visible, false);
  show.render(timeline.openingHour, 0);
  assert.equal(whale.visible, true);
  const vertex = new THREE.Vector3();
  for (const [width, height] of [[1280, 720], [345, 300]]) {
    mount.clientWidth = width;
    mount.clientHeight = height;
    show.resize();
    show.render(timeline.crestHour, 0);
    assert.equal(camera.aspect, width / height);
    assert.equal(whale.visible, true);
    const bounds = new THREE.Box3();
    for (let i = 0; i < whale.geometry.attributes.position.count; i++) {
      whale.getVertexPosition(i, vertex);
      bounds.expandByPoint(vertex.applyMatrix4(whale.matrixWorld).project(camera));
    }
    assert.ok(new THREE.Box3(new THREE.Vector3(-1,-1,-1), new THREE.Vector3(1,1,1)).containsBox(bounds),
      `clipped at ${width}x${height}: ${JSON.stringify(bounds)}`);
    assert.ok(bounds.max.x - bounds.min.x > .35, 'whale occupies at least 17.5% of frame width');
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
