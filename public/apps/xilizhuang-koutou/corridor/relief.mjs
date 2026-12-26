import * as T from 'three';
import {createBuildings} from '../fair/geo-buildings.mjs';
import {orchard} from '../fair/geo-grove.mjs';
import {paintTerrain,roadStrips} from '../fair/geo-land.mjs';
import {makeVillage} from './village.mjs';
import {block} from './route.mjs';

const {x,z,halfW,halfD,base}=block;
const within=(a,b,inset=0)=>Math.abs(a-x)<=halfW-inset&&Math.abs(b-z)<=halfD-inset;

export function cropHouses(buildings){
  return buildings.filter(f=>f.points.every(([a,b])=>within(a,b)));
}

// The copper inlay follows the actual edge heights, even in a grazing view.
function plinth(groundAt){
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
  const vertices=[],tints=[];
  const layers=[0x133e40,0xf1b661,0x256663,0x896045].map(c=>new T.Color(c));
  function emit(point,color){
    vertices.push(...point);
    tints.push(color.r,color.g,color.b);
  }
  for(let side=0;side<4;side++){
    const a=corners[side],b=corners[(side+1)%4];
    const cells=(side%2?halfD:halfW)/15;
    function edge(i){
      const u=x+(a[0]+(b[0]-a[0])*i/cells)*halfW;
      const v=z+(a[1]+(b[1]-a[1])*i/cells)*halfD;
      return [base,base+9,base+15,base+24,groundAt(u,v)].map(h=>[u,h,v]);
    }
    let prev=edge(0);
    for(let i=1;i<=cells;i++){
      const next=edge(i);
      for(let j=0;j<layers.length;j++){
        for(const p of [prev[j],prev[j+1],next[j],next[j],prev[j+1],next[j+1]])emit(p,layers[j]);
      }
      prev=next;
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  geo.computeVertexNormals();
  return new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
}

function land(world,cover,groundAt,outer){
  const geo=new T.PlaneGeometry(halfW*2+outer*2,halfD*2+outer*2,180+outer/15,90+outer/15);
  geo.rotateX(-Math.PI/2).translate(x,0,z);
  const {position}=geo.attributes;
  for(let i=0;i<position.count;i++)position.setY(i,groundAt(position.getX(i),position.getZ(i)));
  return paintTerrain(world,cover,geo);
}

// The static grove uses world metre coordinates. Three fog fades by camera
// depth, so a patch may leave only once its nearest point is behind the mist.
export function groveView(group){
  const forward=new T.Vector3();
  for(const patch of group.children){
    patch.computeBoundingBox();
    patch.boundingSphere=patch.boundingBox.getBoundingSphere(new T.Sphere());
  }
  return (camera,fog)=>{
    if(fog)camera.getWorldDirection(forward);
    const limit=fog?forward.dot(camera.position)+fog.far:Infinity;
    for(const patch of group.children){
      const {center,radius}=patch.boundingSphere;
      patch.visible=!fog||forward.dot(center)-radius<=limit;
    }
  };
}

export function makeRelief(scene,world,{buildings,terrain:{groundAt},cover,clearance}){
  const table=land(world,cover,groundAt,0);
  const rim=plinth(groundAt);
  const streets=roadStrips(world,groundAt);
  const planes=[new T.Plane(new T.Vector3(1,0,0),halfW-x),new T.Plane(new T.Vector3(-1,0,0),halfW+x),
    new T.Plane(new T.Vector3(0,0,1),halfD-z),new T.Plane(new T.Vector3(0,0,-1),halfD+z)];
  streets.material.clippingPlanes=planes;
  scene.add(table.base,rim,streets);
  const homes=cropHouses(buildings);
  const houses=createBuildings(homes,groundAt,680);
  scene.add(houses);
  const forest=orchard(clearance,groundAt,cover,undefined,(a,b)=>within(a,b,6),356);
  const grove=groveView(forest);
  scene.add(forest);
  let horizon,village;
  function frame(air,mpp,time,camera){
    grove(camera,scene.fog);
    // Keep the tabletop edge out of the flying camera. Extend the same height map
    // beyond the four faces only when a flight is actually requested.
    if(air&&!horizon){
      horizon=land(world,cover,groundAt,1080);
      village=makeVillage(homes,groundAt);
      scene.add(horizon.base,village);
    }
    table.base.visible=rim.visible=!air;
    if(horizon)horizon.base.visible=village.visible=air;
    streets.material.clippingPlanes=air?null:planes;
    (air?horizon:table).paint(mpp,time);
  }
  return {frame,houses:homes.length,trees:forest.userData.count,release(){
    table.texture.dispose();horizon?.texture.dispose();
  }};
}

export function releaseScene(scene){
  const trash=new Set();
  scene.traverse(item=>{
    if(item.isInstancedMesh)trash.add(item);
    if(item.geometry)trash.add(item.geometry);
    if(item.shadow)trash.add(item.shadow);
    if(item.material)for(const m of [item.material].flat()){
      trash.add(m);
      if(m.map)trash.add(m.map);
    }
  });
  for(const resource of trash)resource.dispose();
  scene.clear();
}
