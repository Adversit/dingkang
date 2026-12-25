import * as T from 'three';
import {loadVillageModels} from './models.mjs';
import {valley,STOPS} from './valley.mjs';
import {footsteps} from './footsteps.mjs';
import {roadPosition} from './paths.mjs';
import {horizon} from './horizon.mjs';
import {samplePace,sceneRatio} from './scene-quality.mjs';

const clamp=T.MathUtils.clamp, ease=t=>t*t*(3-2*t);
const up=new T.Vector3(0,1,0);
const ground=new T.Plane(up,0);
const direction=new T.Vector3();
const ndc=(x,y)=>new T.Vector2(2*x-1,1-2*y);

// The original context has multisampling. Composite one single-sample texture
// on slower displays, keeping the same canvas for input and postcards.
function singleSample() {
  const buffer=new T.WebGLRenderTarget(1,1);
  buffer.texture.colorSpace=T.SRGBColorSpace;
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:buffer.texture}));
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
  camera.position.z=1;
  const panel=new T.Scene();
  panel.add(quad);
  return {
    draw(renderer,scene,view){
      buffer.setSize(renderer.domElement.width,renderer.domElement.height);
      renderer.setRenderTarget(buffer);
      renderer.render(scene,view);
      renderer.setRenderTarget(null);
      renderer.render(panel,camera);
    },
    dispose(){
      buffer.dispose();
      quad.geometry.dispose();
      quad.material.dispose();
    },
  };
}

export async function openValley(canvas,fair) {
  const small=canvas.clientWidth<700;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const slow=samplePace();
  let town,compact;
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
  const trace=footsteps(scene);
  const ray=new T.Raycaster();
  const target=new T.Vector3(),oldTarget=new T.Vector3(),nextTarget=new T.Vector3();
  const destination=new T.Vector3(),companion=new T.Vector3();
  let place,mode='look',origin,angle=0,rotation=0,viewSize=1,viewTilt=0;
  let width=0,height=0,dusk=Number(fair.night),transition=1,flightHeight=0;
  let openingMix=0;
  let time=0,still=0,lastFootfall=0,greet=0,needsShadows=true;
  const focusPoints = {
    village:[-3.23,1.69,6.1], orchard:[-18.04,2.77,2.92], market:[18.29,1.94,.32], lake:[0,2.8,-20],
  };
  function size() {
    width=Math.max(canvas.clientWidth,1);height=Math.max(canvas.clientHeight,1);
    const dpr=sceneRatio(width,height,devicePixelRatio,!!compact);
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
    if(!same||origin.mode==='walk') {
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
    if(mode==='meet') {
      nextTarget.copy(town.locals[place].body.position);
      nextTarget.y=.88;
    } else nextTarget.fromArray(focus);
    transition=instant||!origin.place?1:0;
    flightHeight=mode==='walk'||origin.mode==='walk'?1.3:mode==='atlas'||origin.mode==='atlas'?.3:same?.22:12.7;
    needsShadows=true;
  }
  function compose(f,close) {
    const studio=close&&(place==='village'||place==='market');
    let x=0,y=0;
    if(mode==='meet'){
      if((width<=790&&height>=width)||width<=560)y=height*f*.246;
      else x=f*Math.min(width*.305,236);
    } else if(studio){
      if(width<=790 && !(height<=550 && width>height)) {
        y=height*f*(place==='village'?.255:.193);
      } else x=width*f*(width<1040?.214:.133);
    } else if(mode==='look'&&place==='orchard'){
      x=width*f*clamp((.91-camera.aspect)*.44,0,.182);
    } else if(!close&&place==='village'){
      x=-width*f*clamp((.84-camera.aspect)*.27,0,.098);
    }
    if(mode==='look'&&width<530&&height>width)y=f*height*clamp((705-height)/1340,.036,.143);
    const previous=camera.view;
    if(x||y){
      if(!previous?.enabled||previous.offsetX!==x||previous.offsetY!==y||previous.fullWidth!==width||previous.fullHeight!==height)
        camera.setViewOffset(width,height,x,y,width,height);
    } else if(previous?.enabled)camera.clearViewOffset();
  }
  function pose(dt,reduced) {
    const high=mode==='atlas',roaming=mode==='walk';
    const seconds=high||origin.mode==='atlas'?1.14:origin.place===place?.53:1.48;
    if(transition<1)transition=reduced?1:Math.min(1,transition+dt/seconds);
    const f=ease(transition), arch=Math.sin(Math.PI*f);
    const step=STOPS[place],close=mode==='play',picking=close&&place==='orchard',meeting=mode==='meet';
    if(roaming) {
      nextTarget.copy(traveler.body.position);
      nextTarget.z-=.83;
      nextTarget.y=.51;
    }
    target.lerpVectors(oldTarget,nextTarget,f);
    target.y+=arch*flightHeight*.25;
    // Keep the entrance and the front boughs within a portrait frame.
    const narrow=clamp(1-camera.aspect,0,.72);
    const span=meeting?4.61:close?(picking?4.92:place==='lake'?7.8:6):step.distance;
    const zoom=close?(picking?1.19:1):viewSize;
    const needWidth=meeting?2.66:close?(picking?5.99:6.15):place==='lake'?5.95:6.42;
    // The courtyard backs onto the overlook. Widen the portrait lens instead of
    // pulling the camera through the wall behind the lake.
    const desired=roaming ? clamp(7.43/Math.max(camera.aspect,.48)/.788,12,19.94) : high ? Math.max(51,30.5/(.788*Math.max(.4,camera.aspect))) : Math.max(span*zoom,needWidth/Math.max(.475,camera.aspect)/.788);
    const distance=!high && !roaming && place==='lake' ? Math.min(close?13:10.8,desired) : desired;
    const fov=T.MathUtils.radToDeg(2*Math.atan(.394*desired/distance));
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    angle=roaming?0:meeting?(place==='orchard'||place==='market'?-.323:.37):high ? (camera.aspect<.92?1.32:.115)+rotation : close?(place==='lake'?.09:0):step.angle+rotation;
    if(openingMix)angle+=Math.sin(time*.21-.82)*.148*openingMix;
    let pitch=roaming?.787+narrow*.15:meeting?.159:high ? .92+viewTilt : close?(picking?.018:place==='lake'?.092:.13):step.pitch+viewTilt+narrow*.022;
    if(openingMix)pitch+=openingMix*(.025+.08*Math.exp(-time*.46)+.025*Math.sin(time*.34));
    const radial=distance*Math.cos(pitch);
    camera.position.set(nextTarget.x+Math.sin(angle)*radial,nextTarget.y+Math.sin(pitch)*distance,nextTarget.z+Math.cos(angle)*radial);
    camera.position.lerp(origin.position,1-f);
    camera.position.y+=arch*flightHeight;
    compose(high||roaming?0:f,close);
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
    if(mode==='walk'){
      const goal=ray.ray.intersectPlane(ground,new T.Vector3());
      if(goal)return {kind:'target',point:{x:goal.x,z:goal.z}};
      return;
    }
    for(const tag of town.tags){
      if(tag.place===place && tag.object.visible && ray.intersectObject(tag.object,true).length) {
        return {kind:tag.kind||'activity',index:tag.i};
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
  function stride(route,dt,reduced) {
    const {x,z}=route.point;
    const pos=traveler.body.position;
    const moving=Math.hypot(x-pos.x,z-pos.z)>.001;
    if(moving)traveler.body.rotation.y=Math.atan2(x-pos.x,z-pos.z);
    traveler.play(moving?'walk':'idle');
    const threshold=z>3.49&&z<5.74&&Math.abs(x)<1.1;
    pos.set(x,threshold?.17:0,z);
    const dog=pup.body.position;
    // Follow the last position instead of cutting across the bend or a gatepost.
    const gap=Math.hypot(dog.x-x,dog.z-z);
    if(moving&&!reduced&&gap<1.21){
      pup.play('idle');
      return {moving,running:false};
    }
    const next=moving&&!reduced?roadPosition({x:x+(dog.x-x)*1.15/gap,z:z+(dog.z-z)*1.15/gap})
      :roadPosition(threshold?{x,z:z+1.18}:{x:x+1.16,z:z+.21});
    const dogAtGate=next.z>3.49&&next.z<5.74&&Math.abs(next.x)<1.1;
    companion.set(next.x,dogAtGate?.17:0,next.z);
    const running=animateActor(pup,companion,dt,6.71,reduced,false);
    return {moving,running};
  }
  function draw({progress,dt,reduced,kite,beat,route,opening=false}) {
    if(!compact&&!reduced&&slow(dt)){
      compact=singleSample();
      renderer.shadowMap.enabled=false;
      size();
    } else if(width!==canvas.clientWidth || height!==canvas.clientHeight)size();
    if(!reduced)time+=dt;
    const oldDusk=dusk;
    openingMix=reduced?0:opening?1:Math.max(0,openingMix-dt*1.5);
    const light=opening&&!reduced?(1-Math.cos(time*.23))*.5:Number(progress.night);
    const amount=light-dusk;
    dusk=reduced||Math.abs(amount)<.001?light:dusk+clamp(amount,-dt*1.4,dt*1.4);
    let walking,running;
    if(route) {
      const motion=stride(route,dt,reduced);
      walking=motion.moving;running=motion.running;
    } else {
      companion.copy(destination);
      companion.x+=1.05;companion.z+=.27;
      walking=animateActor(traveler,destination,dt,2.14,reduced,greet>0);
      running=animateActor(pup,companion,dt,2.78,reduced,false);
    }
    trace(route,time);
    pose(dt,reduced);
    if(greet>0)greet=Math.max(0,greet-dt);
    const marketBeat=place==='market'&&beat>=0;
    town.singer.play(marketBeat?'emote-yes':'idle');
    town.singer.body.position.y=.35+(marketBeat&&!reduced?.065:0);
    town.decorate(progress);
    const paper=kite ? unproject(kite.x,kite.y,-20)
      : place==='lake' && mode==='look' ? unproject(.31+.07*Math.sin(time*.71),.296+.032*Math.cos(time*.8),-20) : null;
    town.animate(time,reduced?0:dt,place,paper,dusk,mode,angle);
    climate(camera,target,time,dusk,!compact);
    if(transition<1 || walking || running || oldDusk!==dusk)still=0;
    else still+=dt;
    renderer.shadowMap.needsUpdate=needsShadows||still<.11;
    needsShadows=false;
    if(compact)compact.draw(renderer,scene,camera);
    else renderer.render(scene,camera);
    const result={moving:transition<1||walking||running||oldDusk!==dusk,
      pin:projected(new T.Vector3(...STOPS[place].pin)),ready:transition>.88};
    if(mode==='look'){
      result.friend=projected(town.locals[place].body.position);
      result.friend.y=Math.max(result.friend.y,projected(traveler.body.position).y);
    }
    if(mode==='atlas')result.points=Object.fromEntries(Object.entries(STOPS).map(([id,stop])=>
      [id,projected(new T.Vector3(...stop.focus))]));
    if(place==='orchard'&&mode==='play')result.fruits=town.clusters.map(f=>projected(f.position));
    if(walking&&time-lastFootfall>.28){result.step=true;lastFootfall=time;}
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
    compact?.dispose();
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
