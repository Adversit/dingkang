import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {makeVillage} from '../public/apps/xilizhuang-koutou/corridor/village.mjs';
import {cropHouses,releaseScene} from '../public/apps/xilizhuang-koutou/corridor/relief.mjs';
import {buildingProfile} from '../public/apps/xilizhuang-koutou/fair/geo-buildings.mjs';
import {decodeTerrain} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';

const flat=()=>152;
const home={id:17,part:1,source:'supplement',heightM:null,estimatedHeightM:null,
  points:[[0,0],[12,0],[12,7],[0,7]]};
const sample=(group,name)=>group.children.find(m=>m.name.startsWith(name)).geometry;
function vertices(g){
  const pos=g.attributes.position;
  return Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i));
}

test('flight detail never decorates a measured or reviewed footprint, or a strip',()=>{
  const ignored=[
    {...home,source:undefined},{...home,waterOverlap:true},{...home,roadOverlap:true},
    {...home,heightM:5},{...home,estimatedHeightM:7},{...home,heightM:0},
    {...home,points:[[0,0],[12,0],[12,1],[0,1]]},
    {...home,points:[[0,0],[6,0],[12,0],[18,0],[18,2],[12,2],[6,2],[0,2]]},
    {...home,points:[[0,0],[43,0],[43,3.5],[0,3.5]]},
  ];
  for(const data of [[],ignored]){
    const empty=makeVillage(data,()=>assert.fail('no terrain reads needed'));
    assert.ok(empty.isGroup);
    assert.equal(empty.children.length,0);
  }
  assert.equal(makeVillage([home],x=>x).children.length,0,'steep drop');
  assert.throws(()=>makeVillage([home],()=>NaN),/finite/);
  const g=makeVillage([...ignored,home],flat);
  assert.equal(g.userData.count,1);
  assert.equal(g.userData.gabled,1);
  assert.equal(g.userData.gates,1);
  releaseScene(g);
});

test('cladding hugs the slope clear of the white block, ridge follows its rotated long side',()=>{
  const rotated={...home,points:home.points.map(([x,z])=>[3800+.8*x-.6*z,-1200+.6*x+.8*z])};
  const original=structuredClone(rotated);
  const land=(x,z)=>170+(x-3800)*.115+(z+1200)*.03;
  const g=makeVillage([rotated],land);
  assert.deepEqual(rotated,original);
  const uv=({x,z})=>[.8*(x-3800)+.6*(z+1200),-.6*(x-3800)+.8*(z+1200)];
  const walls=vertices(sample(g,'Brick'));
  const bottom=walls.filter(p=>p.y<land(p.x,p.z));
  assert.ok(bottom.length>=4);
  for(const p of bottom){
    const [u,v]=uv(p);
    const clearance=Math.max(-u,u-12,-v,v-7);
    assert.ok(clearance>.03&&clearance<.16,'separate outer skin');
    assert.ok(land(p.x,p.z)-p.y<.5);
  }
  const roof=vertices(sample(g,'Tile'));
  const peak=Math.max(...roof.map(v=>v.y));
  const ridge=roof.filter(v=>v.y===peak);
  assert.ok(ridge.length>=2);
  for(const p of ridge)assert.ok(Math.abs(uv(p)[1]-3.5)<.002);
  for(const p of roof)assert.ok(p.y-land(p.x,p.z)>2);
  const again=makeVillage([rotated],land);
  for(let i=0;i<g.children.length;i++)for(const [name,attribute] of Object.entries(g.children[i].geometry.attributes)){
    assert.deepEqual(attribute.array,again.children[i].geometry.attributes[name].array);
  }
  releaseScene(g);releaseScene(again);
});

test('the inside corner of a stepped house remains open',()=>{
  const f={...home,points:[[0,0],[12,0],[12,5],[4,5],[4,14],[0,14]]};
  const g=makeVillage([f],flat);
  assert.equal(g.userData.flat,1);
  const ray=new T.Raycaster(new T.Vector3(9,180,10),new T.Vector3(0,-1,0));
  assert.equal(ray.intersectObject(g).length,0);
  ray.ray.origin.set(2,180,8);
  assert.ok(ray.intersectObject(g).length>0);
  releaseScene(g);
});

test('the actual corridor is deterministic, batched, finite and released with the scene',t=>{
  const read=name=>readFileSync(new URL('../public/apps/xilizhuang-koutou/data/'+name,import.meta.url));
  const layer=JSON.parse(read('footprints.json'));
  const extra=JSON.parse(read('footprints-extra.json'));
  const bytes=read('terrain.bin');
  const {groundAt}=decodeTerrain(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),layer.origin);
  const homes=cropHouses([...layer.buildings,...extra.buildings]);
  assert.equal(homes.length,2846);
  const eligible=homes.filter(f=>buildingProfile(f).schematic);
  assert.equal(eligible.length,876);
  const saved=structuredClone(homes);
  const start=performance.now();
  const g=makeVillage(homes,groundAt);
  const ms=performance.now()-start;
  assert.deepEqual(homes,saved);
  assert.ok(g.userData.count>=650&&g.userData.count<=eligible.length);
  assert.equal(g.userData.gabled+g.userData.flat,g.userData.count);
  assert.ok(g.userData.gates>400);
  assert.ok(g.children.length<100);
  const assets=new Set(),textures=new Set(),materials=new Set();
  let triangles=0,bytesUsed=0;
  for(const mesh of g.children){
    assert.ok(mesh.isMesh&&mesh.castShadow&&mesh.receiveShadow);
    assert.equal(mesh.matrixAutoUpdate,false);
    const geo=mesh.geometry;
    if(mesh.name.startsWith('Brick')){
      // Each facade quad starts and ends below ground. Test between samples
      // too, especially across the slope changes of the XKT1 grid.
      const positions=vertices(geo);
      for(let i=0;i<positions.length;i+=4){
        for(let step=0;step<=20;step++){
          const p=positions[i].clone().lerp(positions[i+3],step/20);
          const below=groundAt(p.x,p.z)-p.y;
          assert.ok(below>0&&below<.75,'wall base must meet the hillside');
        }
      }
    }
    for(const attr of Object.values(geo.attributes)){
      assert.equal(attr.count,geo.attributes.position.count);
      assert.ok(attr.array.every(Number.isFinite));
      bytesUsed+=attr.array.byteLength;
    }
    const normals=geo.attributes.normal;
    for(let i=0;i<normals.count;i++){
      const n=new T.Vector3().fromBufferAttribute(normals,i);
      assert.ok(n.lengthSq()>.99);
      if(mesh.name.startsWith('Tile')){
        assert.ok(n.y>0,'roof must face sky');
        const v=geo.attributes.uv.getY(i);
        assert.ok(v>0&&v<1&&(n.y>.9999)===(v>.5),'keep level roofs out of the tile courses');
      }
    }
    triangles+=(geo.index?.count??geo.attributes.position.count)/3;
    bytesUsed+=geo.index?.array.byteLength??0;
    materials.add(mesh.material);
    assets.add(geo);assets.add(mesh.material);
    if(mesh.material.map){textures.add(mesh.material.map);assets.add(mesh.material.map);}
  }
  assert.ok(triangles<60000);
  assert.ok(textures.size<4&&materials.size<=3);
  assert.ok(bytesUsed<6000000);
  // Probe real georeferenced corners and edge midpoints, including the
  // buildings excluded from modelling. A skin must cover its entire source.
  const sky=new T.Raycaster(new T.Vector3(0,1000,0),new T.Vector3(0,-1,0));
  const roofs=g.children.filter(m=>m.name.startsWith('Tile'));
  const allowed=new Set(eligible);
  let covered=0;
  for(const f of homes){
    const hits=[];
    for(const [i,[x,z]] of f.points.entries()){
      const [x1,z1]=f.points[(i+1)%f.points.length];
      for(const [u,v] of [[x,z],[(x+x1)/2,(z+z1)/2]]){
        sky.ray.origin.set(u,1000,v);
        const intersections=sky.intersectObjects(roofs,false);
        const pick=intersections[0];
        hits.push(!!pick);
        if(pick){
          assert.ok(pick.point.y-groundAt(u,v)>2,'clear of the original low relief');
          assert.ok(intersections.every(hit=>pick.distance+.02>=hit.distance),'adjacent eave crosses a footprint');
        }
      }
    }
    if(hits.some(Boolean)){
      assert.ok(allowed.has(f)&&hits.every(Boolean),'unexpected or incomplete roof over '+f.id);
      covered++;
    }
  }
  assert.equal(covered,g.userData.count);
  const released=new Set();
  for(const asset of assets)asset.addEventListener('dispose',()=>{
    assert.ok(!released.has(asset));
    released.add(asset);
  });
  t.diagnostic(JSON.stringify({...g.userData,meshes:g.children.length,materials:materials.size,textures:textures.size,
    triangles,bytesUsed,ms:+ms.toFixed(1)}));
  const scene=new T.Scene();
  scene.add(g);
  releaseScene(scene);
  assert.equal(released.size,assets.size);
  assert.equal(scene.children.length,0);
});
