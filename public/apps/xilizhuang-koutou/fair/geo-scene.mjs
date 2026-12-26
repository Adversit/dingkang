import * as T from 'three';
import {createBuildings} from './geo-buildings.mjs';
import {terrainMesh,roadStrips} from './geo-land.mjs';
import {orchard} from './geo-grove.mjs';

// A metre here is a metre in the road survey. Orthographic framing keeps a house's
// width legible across rotations. A second, north-up camera lives on the 2D canvas.
export function openLandscape(canvas,world,buildings,cover,terrain,clearance) {
  const {groundAt,elevation}=terrain;
  const low=canvas.clientWidth<740;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,.3,42000);
  const sun=new T.DirectionalLight(0xffedd0,3.18);
  scene.fog=new T.Fog(0xffefce,1000,8000);
  scene.background=new T.Color(0xf4eddd);
  const sky=new T.HemisphereLight(0xe7f2ff,0xb5d3f5,1.51);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(low?1536:2048);
  sun.shadow.bias=-.000052;
  sun.shadow.normalBias=.31;
  Object.assign(sun.shadow.camera,{near:20,far:16500});
  const lowSun=new T.Vector3(-5920,4520,-4050);
  scene.add(sun,sun.target,sky);
  let fields,trees,town;
  try {
    fields=terrainMesh(world,cover,elevation);
    scene.add(fields.base);
    scene.add(roadStrips(world,groundAt));
    town=createBuildings(buildings,groundAt);
    scene.add(town);
    trees=orchard(clearance,groundAt,cover);
    scene.add(trees);
  }catch(error) {
    dispose();
    throw error;
  }

  let width=0,height=0,ratio=0,cx=Infinity,cz=Infinity,radius=0;
  function draw(view,time=0,quality=1) {
    const {mpp,x,z,tilt,yaw}=view;
    const w=view.width,h=view.height;
    const nextRatio=Math.min(devicePixelRatio,2,Math.sqrt(2200000/(w*h)))*quality;
    if(width!==w||height!==h||ratio!==nextRatio){
      width=w;height=h;ratio=nextRatio;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false);
    }
    const y=groundAt(x,z),reach=14000;
    const rim=Math.max(w,h)*mpp;
    const dx=Math.sin(yaw),dz=Math.cos(yaw);
    camera.position.set(x+dx*Math.cos(tilt)*reach,y+Math.sin(tilt)*reach,z+dz*Math.cos(tilt)*reach);
    camera.lookAt(x,y,z);
    camera.top=h*mpp/2;camera.bottom=-camera.top;
    camera.right=w*mpp/2;camera.left=-camera.right;
    camera.updateProjectionMatrix();
    scene.fog.near=reach-.01*mpp*h;
    scene.fog.far=reach+Math.max(420,mpp*h*.93);
    const span=Math.max(210,rim*.87);
    if(Math.hypot(x-cx,z-cz)>radius*.19||radius<span*.87||radius>span*1.44){
      cx=x;cz=z;radius=span;
      sun.target.position.set(x,y,z);
      sun.position.copy(lowSun).add(sun.target.position);
      Object.assign(sun.shadow.camera,{left:-span,right:span,bottom:-span,top:span});
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias=Math.max(.28,span*.00047);
      renderer.shadowMap.needsUpdate=true;
    }
    fields.paint(mpp,time);
    renderer.render(scene,camera);
  }
  function dispose(){
    const resources=new Set();
    scene.traverse(obj=>{
      if(obj.isInstancedMesh)resources.add(obj);
      if(obj.geometry)resources.add(obj.geometry);
      if(obj.shadow)resources.add(obj.shadow);
      if(obj.material){
        resources.add(obj.material);
        if(obj.material.map)resources.add(obj.material.map);
      }
    });
    fields?.texture.dispose();
    for(const resource of resources)resource.dispose();
    renderer.dispose();
  }
  return {draw,dispose};
}
