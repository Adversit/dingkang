import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as T from '../public/apps/yourwar-battle-forge/assets/vendor/three.module.js';
import {createWorld} from '../public/apps/xilizhuang-koutou/world.mjs';
import {journey,decodeTerrain} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';
import {sightCamera,focusAt,sights,framing,negative} from '../public/apps/xilizhuang-koutou/corridor/viewfinder-rules.mjs';
import {releaseScene} from '../public/apps/xilizhuang-koutou/corridor/relief.mjs';
import {flightCode} from '../public/apps/xilizhuang-koutou/corridor/souvenir-qr.mjs';

test('moving shutters reach three levels from both sides, manual operation never times out',()=>{
  assert.deepEqual(sights.map(item=>item.id),['swallow','carp','deer']);
  for(let i=0;i<3;i++){
    const hits=new Set();
    for(let j=0;j<600;j++){
      const {offset,stars}=focusAt(i,j/60);
      assert.ok(Math.abs(offset)<=1);
      if(j===0)assert.equal(stars,0);
      hits.add(stars);
    }
    assert.deepEqual([...hits].sort(),[0,1,2,3]);
    for(const position of [-3,-2,-1,0,1,2,3]){
      const fromStart=focusAt(i,0,position);
      assert.deepEqual(focusAt(i,1e5,position),fromStart);
      assert.equal(fromStart.stars,position===0?3:0);
    }
  }
});

test('camera crop follows the same reticle on high density landscape devices',()=>{
  const [x,y,w,h]=negative(510,385);
  assert.deepEqual(negative(1020,770,385),[x*2,y*2,w*2,h*2]);
});

test('all sight cameras sit above terrain with visible targets including portrait and split panes',()=>{
  const read=f=>readFileSync(new URL('../public/apps/xilizhuang-koutou/data/'+f,import.meta.url));
  const world=createWorld(JSON.parse(read('roads.json')));
  const path=journey(world),{groundAt}=decodeTerrain(new Uint8Array(read('terrain.bin')).buffer,world.data.origin);
  for(const [w,h] of [[320,520],[348,812],[520,320],[1440,850],[2200,555]]) {
    const [x,y,width,height]=negative(w,h);
    assert.ok(x>=0&&y>=0&&x+width<=w&&y+height<=h);
    const frame=framing(w,h);
    assert.ok(frame.x-frame.radius>=0&&frame.y-frame.radius>0);
    assert.ok(frame.x+frame.radius<=w&&frame.y+frame.radius<=h);
    for(const shot of sights){
      assert.ok(shot.metres>0&&shot.metres<path.length);
      const rig=sightCamera(shot,path,groundAt,w/h);
      assert.ok(rig.eye[1]>groundAt(rig.eye[0],rig.eye[2])+7);
      const view=new T.PerspectiveCamera(w>h*1.8?46:w<h?63:55,w/h,1,2150);
      view.position.fromArray(rig.eye);view.lookAt(...rig.look);view.updateMatrixWorld();
      const p=path.locate(shot.metres);
      const gate=new T.Vector3(p.x,groundAt(p.x,p.z)+20,p.z).project(view);
      assert.ok(Math.abs(gate.x)<.93&&Math.abs(gate.y)<.9&&gate.z<1,shot.name);
    }
  }
});

test('three articulated ornaments stay inside the geometry budget and release every model and texture',async t=>{
  const original=globalThis.document;
  const nil=()=>{};
  const ctx={save:nil,restore:nil,beginPath:nil,fill:nil,fillRect:nil,arc:nil,ellipse:nil,
    translate:nil,scale:nil,rotate:nil,moveTo:nil,lineTo:nil,stroke:nil,quadraticCurveTo:nil,setLineDash:nil,
    createLinearGradient:()=>({addColorStop:nil})};
  globalThis.document={createElement(tag){
    assert.equal(tag,'canvas');return {getContext:()=>ctx};
  }};
  t.after(()=>{if(original===undefined)delete globalThis.document;else globalThis.document=original;});
  for(const sight of sights){
    const {makeCharm}=await import('../public/apps/xilizhuang-koutou/corridor/charms/'+sight.id+'.mjs');
    const {group,pose}=makeCharm(T);
    let draws=0,triangles=0;
    const resources=new Set(),released=new Set();
    group.traverse(item=>{
      if(!item.isMesh)return;
      draws++;
      const mesh=item.geometry;
      triangles+=(mesh.index?.count??mesh.attributes.position.count)*(item.isInstancedMesh?item.count:1)/3;
      resources.add(mesh);resources.add(item.material);
      if(item.isInstancedMesh)resources.add(item);
      if(item.material.map){
        const map=item.material.map;
        resources.add(map);
        assert.ok(Math.max(map.image.width,map.image.height)<=512);
      }
    });
    assert.ok(draws<60&&triangles<20000,sight.name);
    const at=time=>{
      pose(time);group.updateMatrixWorld();
      const matrices=[];
      group.traverse(obj=>matrices.push(...obj.matrixWorld.elements));
      assert.ok(matrices.every(Number.isFinite));
      return matrices;
    };
    const expected=at(2.2);
    assert.notDeepEqual(at(.9),expected);
    assert.deepEqual(at(2.2),expected);
    for(const resource of resources)resource.addEventListener('dispose',()=>released.add(resource));
    releaseScene(group);
    assert.deepEqual(released,resources);
  }
});

test('the triptych encodes a public flight link without the sender’s state',()=>{
  const vendor=readFileSync(new URL('../lib/hub/vendor/qrcodegen.ts',import.meta.url),'utf8');
  const exports={};
  runInNewContext(ts.transpileModule(vendor,{compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,
  }}).outputText,{exports});
  const {QrCode,QrSegment,Ecc}=exports;
  const qr=QrCode.encodeSegments(QrSegment.makeSegments(
    'https://dingkang.vercel.app/?app=xilizhuang-koutou&map=flight',
  ),Ecc.MEDIUM,1,40,1);
  assert.equal(qr.size,flightCode.length);
  flightCode.forEach((row,y)=>{
    assert.equal(row.length,qr.size);
    for(let x=0;x<row.length;x++)assert.equal(row[x],qr.getModule(x,y)?'1':'0');
  });
});
