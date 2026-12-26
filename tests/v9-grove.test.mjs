import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {decodeClearance} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';
import {orchard} from '../public/apps/xilizhuang-koutou/fair/geo-grove.mjs';
import {groveView,releaseScene} from '../public/apps/xilizhuang-koutou/corridor/relief.mjs';

test('fog hides only groves wholly beyond the camera plane and restores the whole map',()=>{
  const forest=new T.Group(),geometry=new T.BoxGeometry(2,2,2),material=new T.MeshBasicMaterial();
  for(const [x,z] of [[55,-200],[60,-323],[40,-306],[1950,-110],[55,250],[55,-347]]){
    const mesh=new T.InstancedMesh(geometry,material,1);
    mesh.setMatrixAt(0,new T.Matrix4().makeTranslation(x,3,z));
    forest.add(mesh);
  }
  const draw=groveView(forest);
  const camera=new T.PerspectiveCamera();
  camera.position.set(55,3,-105);
  const fog=new T.Fog(0xffffff,110,200);
  draw(camera,fog);
  const visible=()=>forest.children.map(p=>p.visible);
  assert.deepEqual(visible(),[true,false,true,true,true,false]);
  camera.rotation.set(0,Math.PI,0);
  draw(camera,fog);
  assert.deepEqual(visible(),[true,true,true,true,false,true]);
  camera.lookAt(1900,3,-105);
  draw(camera,fog);
  assert.deepEqual(visible(),[true,true,true,false,true,true]);
  draw(camera,null);
  assert.ok(visible().every(Boolean));
  releaseScene(forest);
});

test('smaller flight batches preserve the transforms and colours of every visible tree',()=>{
  // Two separated strips of synthetic land cover. The road mask is empty.
  const cover=new Uint8Array(1200*950);
  for(let row=300;row<938;row+=8)for(let col=240;col<939;col+=11){
    cover[row*1200+col]=[50,10,30,10][(col+row)%4];
  }
  const mask=new Uint8Array(720000);
  const woods=tile=>orchard(mask,(x,z)=>x-z,cover,undefined,(x,z)=>x>0&&z>-2800,tile);
  const source=woods(),flight=woods(356);
  assert.ok(source.userData.count>300);
  assert.equal(flight.userData.count,source.userData.count);
  assert.ok(flight.children.length>source.children.length);
  function trees(woods){
    const matrix=new T.Matrix4(),color=new T.Color(),list=[];
    for(const patch of woods.children)for(let i=0;i<patch.count;i++){
      patch.getMatrixAt(i,matrix);
      if(patch.instanceColor)patch.getColorAt(i,color);
      list.push([...matrix.elements,...(patch.instanceColor?color.toArray():[])].join(','));
    }
    return list.sort();
  }
  assert.deepEqual(trees(flight),trees(source));
  const disposed=new Set(),expected=new Set();
  flight.traverse(item=>{
    if(!item.isInstancedMesh)return;
    for(const resource of [item,item.material,item.geometry])expected.add(resource);
  });
  for(const item of expected)item.addEventListener('dispose',()=>disposed.add(item));
  releaseScene(flight);
  assert.deepEqual(disposed,expected);
  assert.equal(flight.children.length,0);
  releaseScene(source);
});

const bytes=name=>readFileSync(new URL('../public/apps/xilizhuang-koutou/data/'+name,import.meta.url));
const digest=data=>createHash('sha256').update(data).digest('hex');

test('one shared 5 m exclusion layer is tied to the declared map and building revisions',async()=>{
  const sources=createHash('sha256');
  for(const layer of ['roads','footprints','footprints-extra'])sources.update(JSON.stringify(JSON.parse(bytes(layer+'.json'))));
  assert.equal(sources.digest('hex'),'c3f3b9ce2cd0f5af854ac4633bc5936f79f2bbde0eabd1280950c4b39114eeff');
  assert.equal(digest(bytes('cover.png')),'854d45de2dd721d7570143289d422df0ba2aa24e0e644fa9e10516cbcfaecf35');
  const grid=await decodeClearance(new Blob([bytes('clearance.bin')]));
  assert.equal(grid.byteLength,2400*2400/8);
  assert.equal(digest(grid),'430f8bf5e911e0a069cac806ebd5cab0f947031a3dbd63fe6ef913c8e7709829');
  await assert.rejects(decodeClearance(new Blob([gzipSync(grid.subarray(1))])),RangeError);
  await assert.rejects(decodeClearance(new Blob([bytes('clearance.bin').subarray(0,700)])));
});

test('blocked bits remove trees and a missing mask cannot fill roads with new trees',()=>{
  const source=new Uint8Array(1200*920);
  source.fill(10,1200*875,1200*876);
  const woods=mask=>orchard(mask,()=>0,source);
  const mask=new Uint8Array(720000);
  const original=woods(mask);
  const point=new T.Matrix4();
  original.children[0].getMatrixAt(0,point);
  const {x,z}=new T.Vector3().setFromMatrixPosition(point);
  const cell=Math.floor(780+x/5)+2400*Math.floor(1680+z/5);
  mask[cell>>3]|=1<<(cell&7);
  const changed=woods(mask);
  for(const mesh of changed.children)for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,point);
    const loc=new T.Vector3().setFromMatrixPosition(point);
    assert.notEqual(Math.floor(780+loc.x/5)+2400*Math.floor(1680+loc.z/5),cell);
  }
  assert.ok(changed.userData.count>0);
  assert.equal(woods(undefined).userData.count,0);
  assert.equal(woods(mask.fill(255)).userData.count,0);
  releaseScene(original);releaseScene(changed);
});
