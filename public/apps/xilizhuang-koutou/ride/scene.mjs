import * as T from 'three';
import {createBuildings} from '../fair/geo-buildings.mjs';
import {terrainMesh} from '../fair/geo-land.mjs';
import {orchard} from '../fair/geo-grove.mjs';
import {corridor} from './corridor.mjs';
import {cyclist} from './rider.mjs';
import {streets,deck} from './street.mjs';
import {autumnWind,markers} from './wind.mjs';
import {festival} from './market.mjs';
import {verges} from './verge.mjs';
import {daylight} from './lamplight.mjs';
import {skyDome} from './sky.mjs';

function discard(scene,renderer,resources) {
  scene.traverse(obj=>{
    if(obj.geometry)resources.add(obj.geometry);
    if(obj.isInstancedMesh)resources.add(obj);
    if(obj.material){
      resources.add(obj.material);
      if(obj.material.map)resources.add(obj.material.map);
    }
    if(obj.shadow)resources.add(obj.shadow);
  });
  for(const resource of resources)resource.dispose();
  renderer.dispose();
}

export async function rideScene(canvas,world,path,layers,models,print,stage) {
  const {buildings,terrain:{groundAt,elevation},cover}=layers;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  const scene=new T.Scene(),resources=new Set();
  const camera=new T.PerspectiveCamera(55,1,.12,435);
  const sun=new T.DirectionalLight(0xffdfa4,3.15);
  const ambient=new T.HemisphereLight(0xe6f4ff,0xeec8a0,1.68);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.type=T.PCFShadowMap;
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(canvas.clientWidth<700?1024:1536);
  sun.shadow.bias=-.00028;
  sun.shadow.normalBias=.042;
  const lens=sun.shadow.camera;
  Object.assign(lens,{near:1,far:155,left:-29,right:29,top:29,bottom:-29});
  lens.updateProjectionMatrix();
  scene.fog=new T.FogExp2(0xf6dab0,.0068);
  scene.add(sun,sun.target,ambient);
  const dispose=()=>discard(scene,renderer,resources);
  const player=cyclist();
  scene.add(player.group);
  const collect=markers(scene,path,groundAt),wind=autumnWind(scene);
  let fields,sky,foliage,show,lighting;
  try {
    sky=skyDome(path,groundAt);
    scene.add(sky.dome);
    resources.add(sky.ridges);
    const ground=corridor(world,buildings);
    await stage();
    fields=terrainMesh(world,cover,elevation);
    scene.add(fields.base);
    resources.add(fields.texture);
    scene.add(streets(ground,groundAt));
    await stage('正在铺开沿途的道路');
    const homes=createBuildings(ground.footprints,groundAt,165);
    scene.add(homes);
    lighting=daylight(scene,player.lean,homes,sun,ambient);
    // Compile the shared road, building and rider shaders while the groves are planted.
    const ready=renderer.compileAsync(scene,camera);
    await stage();
    scene.add(orchard(world,ground.footprints,groundAt,cover,(x,z)=>ground.roadside(x,z,18)));
    await stage();
    foliage=verges(scene,models,path,ground,groundAt,cover);
    await stage('正在挂起口头集的灯笼');
    show=festival(scene,path,ground,groundAt,foliage.stalls,print,lighting.lit);
    await stage();
    await ready;
    await renderer.compileAsync(scene,camera);
    await stage();
    if(renderer.getContext().isContextLost())throw Error('三维画面中断');
  }catch(error) {
    dispose();
    throw error;
  }

  let width=0,height=0;
  const target=new T.Vector3();
  const p=player.group;
  function draw({line,m,time,phase,offset=0,bank=0,count=0,orbit=0,overview=false,quiet=false,pair,stop,side,dusk=0,lens:shot},format) {
    const w=format?.width??canvas.clientWidth,h=format?.height??canvas.clientHeight;
    if(!w||!h)return;
    if(width!==w||height!==h){
      width=w;height=h;
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,Math.sqrt(1520000/(w*h))));
      renderer.setSize(w,h,false);
    }
    const pose=line.pose(m);
    const {yaw,look}=pose;
    const shift=line.lane(m);
    const alongX=pose.x-Math.cos(yaw)*shift,alongZ=pose.z+Math.sin(yaw)*shift;
    const x=alongX-Math.cos(yaw)*offset,z=alongZ+Math.sin(yaw)*offset;
    const y=groundAt(x,z)+deck-Math.abs(shift+offset)*.006;
    const ahead=path.locate(m+1.3),behind=path.locate(m-1.3);
    const slope=(groundAt(ahead.x,ahead.z)-groundAt(behind.x,behind.z))/Math.max(1.3,ahead.m-behind.m);
    p.position.set(x,y,z);
    p.rotation.set(-Math.atan(slope),yaw,0,'YXZ');
    player.pose(m,time,phase,bank,count);

    const heading=look+orbit+(overview||shot?0:.115);
    const sin=Math.sin(heading),cos=Math.cos(heading);
    const narrow=w/h<.79;
    const reach=shot?.reach??(overview?14:narrow?5.58:6.28);
    const high=shot?.high??(overview?13:narrow?2.97:2.68);
    const cx=alongX-reach*sin,cz=alongZ-reach*cos;
    camera.position.set(cx,Math.max(y+high,groundAt(cx,cz)+(shot?.66:1.55)),cz);
    const rise=overview?0:Math.max(-.065,Math.min(.065,slope));
    camera.aspect=w/h;
    camera.fov=shot?.fov??(overview?53:narrow?62:51);
    const baseline=Math.atan((camera.position.y-y)/reach);
    const delta=(narrow ? .394 : .484)*Math.tan(camera.fov*Math.PI/360);
    const pitch=baseline-Math.atan(delta)+(h<650&&narrow?.055:0);
    const ty=overview?y+1.1:camera.position.y-(reach+4)*Math.tan(pitch)+rise*2;
    target.set(alongX+sin*4,ty,alongZ+cos*4);
    if(shot)target.set(alongX,y+shot.focus,alongZ);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    sun.target.position.set(x+sin*11,y,z+cos*11);
    lighting.set(dusk);
    sun.position.copy(lighting.light).add(sun.target.position);
    renderer.shadowMap.needsUpdate=true;
    fields.paint(.07,time);
    foliage.move(m);
    show(m,time,heading);
    wind(x,y,z,time,heading,quiet);
    collect(camera,m,time,pair,stop,side,stop?line.lane(stop):0);
    sky.set(camera,m,time,dusk);
    renderer.render(scene,camera);
  }
  return {draw,dispose};
}
