import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {locate} from '../public/apps/xilizhuang-koutou/compare/pick.mjs';

function load(key) {
  const glb=gunzipSync(readFileSync(new URL('../public/apps/xilizhuang-koutou/compare/'+key+'.bin',import.meta.url)));
  const end=20+glb.readUInt32LE(12);
  const data=JSON.parse(glb.toString('utf8',20,end));
  const root=data.nodes[0];
  const terrain=data.nodes.find(node=>node.name.startsWith('地形'));
  const primitive=data.meshes[terrain.mesh].primitives[0];
  function attribute(id) {
    const entry=data.accessors[id], view=data.bufferViews[entry.bufferView];
    const offset=glb.byteOffset+end+8+(view.byteOffset??0)+(entry.byteOffset??0);
    const ArrayType={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[entry.componentType];
    const n=entry.type==='VEC3'?3:1;
    return new T.BufferAttribute(new ArrayType(glb.buffer,offset,n*entry.count),n);
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',attribute(primitive.attributes.POSITION));
  mesh.setIndex(attribute(primitive.indices));
  const ground=new T.Mesh(mesh);
  ground.name=terrain.name;
  ground.applyMatrix4(new T.Matrix4().fromArray(root.matrix));
  const scene=new T.Scene();
  scene.add(ground);
  scene.updateMatrixWorld();
  const cam=new T.OrthographicCamera(-720,720,750,-690,1,5000);
  cam.position.set(0,3000,0);
  cam.up.set(0,0,-1);
  cam.lookAt(0,0,0);
  cam.updateMatrixWorld();
  return {ground,cam,scene,survey:root.extras};
}

for (const key of ['village','town']) {
  test(key+' uses projected model positions and its original ground elevations',()=>{
    const model=load(key);
    const vertices=model.ground.geometry.attributes.position;
    const {center,baseMetres}=model.survey;
    for(const i of [84,177,558,840,1117,1512]){
      const source=new T.Vector3().fromBufferAttribute(vertices,i);
      const point=source.clone().applyMatrix4(model.ground.matrixWorld);
      const screen=point.clone().project(model.cam);
      const spot=locate(model,screen.x,screen.y);
      assert.ok(spot.point.distanceTo(point)<1e-4);
      assert.ok(Math.abs(spot.x-source.x)<1e-4 && Math.abs(spot.z-source.z)<1e-4);
      assert.ok(Math.abs(spot.elevation-source.y)<1e-4);
      assert.ok(Math.abs(spot.elevation-spot.point.y-baseMetres)<1e-4);
    }
    assert.equal(locate(model,.98,.96),null);
    const roof=new T.Mesh(new T.BoxGeometry(30,8,24));
    roof.name='Roofs_0';
    roof.position.set(-137,90,99);
    const tree=roof.clone();
    tree.name='秋林';
    tree.position.y=140;
    model.scene.add(roof,tree);
    model.scene.updateMatrixWorld();
    model.cam.position.set(324,974,620);
    model.cam.lookAt(0,40,0);
    model.cam.updateMatrixWorld();
    const roofTop=new T.Vector3(-137,94,99);
    const pixel=roofTop.clone().project(model.cam);
    const result=locate(model,pixel.x,pixel.y);
    assert.ok(result.point.distanceTo(roofTop)<.001);
    assert.ok(Math.abs(result.x-center[0]+137)<.001 && Math.abs(result.z-center[1]-99)<.001);
    assert.ok(result.elevation<baseMetres+90);
    const over=tree.position.clone().project(model.cam);
    assert.ok(locate(model,over.x,over.y).point.y<120);
    roof.visible=false;
    assert.ok(locate(model,pixel.x,pixel.y).point.y<90);
  });
}
