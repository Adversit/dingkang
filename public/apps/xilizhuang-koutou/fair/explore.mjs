import * as T from 'three';
import {loadVillageModels} from './models.mjs';
import {valley,STOPS} from './valley.mjs';
import {horizon} from './horizon.mjs';

const clamp=T.MathUtils.clamp, ease=t=>t*t*(3-2*t);
const up=new T.Vector3(0,1,0);
const ground=new T.Plane(up,0);
const direction=new T.Vector3();
const ndc=(x,y)=>new T.Vector2(2*x-1,1-2*y);

export async function openValley(canvas,fair) {
  const small=canvas.clientWidth<700;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  let town;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.08,180);
  const climate=horizon(scene,small);
  try{
    const models=await loadVillageModels();
    town=valley(scene,models,fair);
  }catch(error){
    dispose();
    throw error;
  }
  const {traveler,pup}=town;
  const ray=new T.Raycaster();
  const target=new T.Vector3(),oldTarget=new T.Vector3(),nextTarget=new T.Vector3();
  const destination=new T.Vector3();
  let place,mode='look',origin,angle=0,rotation=0,viewSize=1,viewTilt=0;
  let width=0,height=0,quality=1,dusk=Number(fair.night),transition=1,flightHeight=0;
  let time=0,still=0,lastFootfall=0,greet=0,needsShadows=true,cost=0,samples=0;
  const focusPoints = {
    village:[-3.23,1.69,6.1], orchard:[-18.04,2.77,2.92], market:[18.29,1.94,.32], lake:[0,2.8,-20],
  };
  function size() {
    width=Math.max(canvas.clientWidth,1);height=Math.max(canvas.clientHeight,1);
    const dpr=Math.min(devicePixelRatio,small?1.65:1.48,Math.sqrt(2160000/(width*height)))*quality;
    renderer.setPixelRatio(dpr);
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    needsShadows=true;
  }
  function move(placeId,activity,instant=false) {
    const same=place===placeId;
    const step=STOPS[placeId];
    origin={place,mode,position:camera.position.clone()};
    oldTarget.copy(target);
    if(!same) {
      const [x,z]=step.walk;
      destination.set(x-.46,0,z);
      traveler.body.position.copy(destination);
      traveler.body.rotation.y=step.angle+.31;
      pup.body.position.set(x+.62,0,z+.11);
      pup.body.rotation.y=step.angle-.39;
    }
    rotation=viewTilt=0;viewSize=1;
    mode=activity;place=placeId;
    const focus=mode==='atlas'?[0,1,-3.52]:activity==='look'?step.focus:focusPoints[placeId];
    nextTarget.fromArray(focus);
    transition=instant||!origin.place?1:0;
    flightHeight=mode==='atlas'||origin.mode==='atlas'?.3:same?.22:12.7;
    needsShadows=true;
  }
  function compose(f,close) {
    const studio=close&&(place==='village'||place==='market');
    let x=0,y=0;
    if(studio){
      if(width<=790 && !(height<=550 && width>height)) {
        y=height*f*(place==='village'?.255:.193);
      } else x=width*f*(width<1040?.214:.133);
    } else if(!close&&place==='village'){
      x=-width*f*clamp((.84-camera.aspect)*.27,0,.098);
    }
    const previous=camera.view;
    if(x||y){
      if(!previous?.enabled||previous.offsetX!==x||previous.offsetY!==y||previous.fullWidth!==width||previous.fullHeight!==height)
        camera.setViewOffset(width,height,x,y,width,height);
    } else if(previous?.enabled)camera.clearViewOffset();
  }
  function pose(dt,reduced) {
    const high=mode==='atlas';
    const seconds=high||origin.mode==='atlas'?1.14:origin.place===place?.53:1.48;
    if(transition<1)transition=reduced?1:Math.min(1,transition+dt/seconds);
    const f=ease(transition), arch=Math.sin(Math.PI*f);
    const step=STOPS[place],close=mode!=='look',picking=close&&place==='orchard';
    target.lerpVectors(oldTarget,nextTarget,f);
    target.y+=arch*flightHeight*.25;
    // Keep the entrance and the front boughs within a portrait frame.
    const narrow=clamp(1-camera.aspect,0,.72);
    const span=close?(picking?4.92:place==='lake'?7.8:6):step.distance;
    const zoom=close?(picking?1.19:1):viewSize;
    const needWidth=close?(picking?5.99:6.15):place==='lake'?5.95:6.42;
    // The courtyard backs onto the overlook. Widen the portrait lens instead of
    // pulling the camera through the wall behind the lake.
    const desired=high ? Math.max(51,30.5/(.788*Math.max(.4,camera.aspect))) : Math.max(span*zoom,needWidth/Math.max(.475,camera.aspect)/.788);
    const distance=!high && place==='lake' ? Math.min(close?13:10.8,desired) : desired;
    const fov=T.MathUtils.radToDeg(2*Math.atan(.394*desired/distance));
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    angle=high ? (camera.aspect<.92?1.32:.115)+rotation : close?(place==='lake'?.09:0):step.angle+rotation;
    const pitch=high ? .92+viewTilt : close?(picking?.018:place==='lake'?.092:.13):step.pitch+viewTilt+narrow*.022;
    const radial=distance*Math.cos(pitch);
    camera.position.set(nextTarget.x+Math.sin(angle)*radial,nextTarget.y+Math.sin(pitch)*distance,nextTarget.z+Math.cos(angle)*radial);
    camera.position.lerp(origin.position,1-f);
    camera.position.y+=arch*flightHeight;
    compose(high?0:f,close);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const dist=camera.position.distanceTo(target);
    const rise=clamp((dist-18)/30,0,1);
    scene.fog.near=10+rise*(dist-22);
    scene.fog.far=52+rise*(dist-10);
    if(f<1)needsShadows=true;
  }
  function walk(x,z) {
    const [cx,cz,rx,rz]=STOPS[place].walk;
    const len=Math.max(1,Math.hypot((x-cx)/rx,(z-cz)/rz));
    destination.set(cx+(x-cx)/len,0,cz+(z-cz)/len);
    greet=0;
  }
  function animateActor(npc,to,dt,rate,reduced,special) {
    const {body}=npc;
    direction.subVectors(to,body.position);
    const d=direction.length();
    if(d>.032) {
      body.rotation.y=Math.atan2(direction.x,direction.z);
      body.position.addScaledVector(direction,reduced?1:Math.min(1,rate*dt/d));
      npc.play('walk');
      return true;
    }
    npc.play(special?'emote-yes':'idle');
    if(special)body.rotation.y=angle;
    return false;
  }
  function projected(point) {
    const pos=point.clone().project(camera);
    return {x:.5+pos.x*.5,y:.5-pos.y*.5};
  }
  function unproject(x,y,z) {
    ray.setFromCamera(ndc(x,y),camera);
    return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-z),new T.Vector3());
  }
  function pointer(x,y) {
    if(transition<1)return;
    ray.setFromCamera(ndc(x,y),camera);
    for(const tag of town.tags){
      if(tag.place===place && tag.object.visible && ray.intersectObject(tag.object,true).length) {
        return {kind:'activity',index:tag.i};
      }
    }
    if([pup,traveler].some(a=>ray.intersectObject(a.body,true).length)) {
      greet=1.4;
      pup.body.rotation.y=angle;
      return {kind:'greet'};
    }
    const goal=ray.ray.intersectPlane(ground,new T.Vector3());
    if(goal){walk(goal.x,goal.z);return {kind:'walk'};}
  }
  function draw({progress,dt,reduced,kite,beat}) {
    if(width!==canvas.clientWidth || height!==canvas.clientHeight)size();
    if(!reduced)time+=dt;
    const oldDusk=dusk;
    const amount=Number(progress.night)-dusk;
    dusk=reduced?Number(progress.night):dusk+clamp(amount,-dt*1.4,dt*1.4);
    if(Math.abs(amount)<.001)dusk=Number(progress.night);
    pose(dt,reduced);
    const dogTo=destination.clone();
    dogTo.x+=.84;dogTo.z+=.28;
    const walking=animateActor(traveler,destination,dt,2.14,reduced,greet>0);
    const running=animateActor(pup,dogTo,dt,2.78,reduced,false);
    if(greet>0)greet=Math.max(0,greet-dt);
    const marketBeat=place==='market'&&beat>=0;
    town.singer.play(marketBeat?'emote-yes':'idle');
    town.singer.body.position.y=.35+(marketBeat&&!reduced?.065:0);
    town.decorate(progress);
    const paper=kite ? unproject(kite.x,kite.y,-20)
      : place==='lake' && mode==='look' ? unproject(.31+.07*Math.sin(time*.71),.296+.032*Math.cos(time*.8),-20) : null;
    town.animate(time,reduced?0:dt,place,paper,dusk);
    climate(camera,target,time,dusk);
    if(transition<1 || walking || running || oldDusk!==dusk)still=0;
    else still+=dt;
    renderer.shadowMap.needsUpdate=needsShadows||still<.11;
    needsShadows=false;
    renderer.render(scene,camera);
    const result={moving:transition<1||walking||running||oldDusk!==dusk,
      pin:projected(new T.Vector3(...STOPS[place].pin)),ready:transition>.88};
    if(mode==='atlas')result.points=Object.fromEntries(Object.entries(STOPS).map(([id,stop])=>
      [id,projected(new T.Vector3(...stop.focus))]));
    if(place==='orchard'&&mode==='play')result.fruits=town.clusters.map(f=>projected(f.position));
    if(walking&&time-lastFootfall>.28){result.step=true;lastFootfall=time;}
    if(!reduced && transition===1 && dt>0 && samples<25) {
      if(samples>=4)cost+=dt;
      samples++;
      if(samples===25 && cost/21>.058){quality=.76;size();}
    }
    return result;
  }
  function dispose(){
    const maps=new Set(),materials=new Set(),geometries=new Set();
    scene.traverse(node=>{
      if(node.geometry)geometries.add(node.geometry);
      if(node.material)for(const mat of [node.material].flat()){
        materials.add(mat);if(mat.map)maps.add(mat.map);
      }
      if(node.isInstancedMesh)node.dispose();
      if(node.shadow)node.shadow.dispose();
    });
    for(const resource of [...maps,...materials,...geometries])resource.dispose();
    renderer.dispose();
  }
  size();
  move(fair.place,'look',true);
  return {
    draw,move,pointer,dispose,canvas,
    turn(dx,dy){
      const limit=mode==='atlas'?.165:place==='lake'?.34:.88;
      rotation=clamp(rotation-dx*1.69,-limit,limit);
      viewTilt=clamp(viewTilt+dy*.86,-.13,mode==='atlas'?.14:.68);
    },
    zoom(amount){viewSize=clamp(viewSize+amount,.84,place==='lake'?1.05:1.34);},
    step(x,z){walk(destination.x+x*.54,destination.z+z*.47);},
    greet(){greet=1.21;},
  };
}
