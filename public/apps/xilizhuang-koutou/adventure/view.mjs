import * as T from 'three';
import {sceneRatio,samplePace} from '../fair/scene-quality.mjs';
import {altitude,relics} from './land.mjs';
import {clamp,ease,smooth,workshop,disposeScene} from './forms.mjs';
import {buildTown} from './town.mjs';
import {grow} from './grove.mjs';
import {floor} from './ground.mjs';
import {environment} from './sky.mjs';
import {company} from './company.mjs';
import {effects,closeBranch} from './souvenirs.mjs';
import {fruit} from './story.mjs';

export async function openLandscape(canvas,p){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.045,136);
  const small=canvas.clientWidth<720;
  const r=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  r.shadowMap.enabled=true;
  r.shadowMap.type=T.PCFShadowMap;
  r.shadowMap.autoUpdate=false;
  const kit=workshop(scene);
  const sky=environment(scene,small);
  const footlights=new T.PointLight(0xffdfab,0,9,1.55);
  footlights.position.set(.126,3.73,-64.8);
  scene.add(footlights);
  const hill=floor(scene,kit,small);
  const fx=effects(scene,kit,p);
  const branch=closeBranch(camera,kit,fruit);
  scene.add(camera);
  let family;
  try{
    buildTown(kit);
    grow(kit);
    kit.finish();
    family=await company(scene,kit,p);
  }catch(error){
    dispose();throw error;
  }
  const slow=samplePace(),vector=new T.Vector3(),caster=new T.Raycaster();
  const center=new T.Vector3(),eye=new T.Vector3(),aim=new T.Vector3();
  let width=0,height=0,compact=false;
  let light=[0,.18,.33,.52,.95][p.phase],bridge=Number(p.phase>=3),opening=0;
  let callout=0;
  function point(x,y){
    caster.setFromCamera({x:2*x-1,y:1-2*y},camera);
    return hill.pick(caster.ray);
  }
  function project(x,y,z){
    vector.set(x,y,z).applyMatrix4(camera.matrixWorldInverse);
    if(vector.z>=-.28)return null;
    vector.applyMatrix4(camera.projectionMatrix);
    return {x:(.5+.5*vector.x)*width,y:(.5-.5*vector.y)*height};
  }
  // Approach points are on the path, often a full character's width away
  // from the performer. Size each touch target in the current camera view.
  function select(u,v,goal){
    const px=u*width,py=v*height;
    function hit(node,above,span){
      if(!node?.visible)return false;
      const {x,y,z}=node.position;
      const c=project(x,y+above,z);
      if(!c)return false;
      const top=project(x,y+above+span,z);
      const radius=Math.max(28,top?Math.hypot(c.x-top.x,c.y-top.y):0);
      return Math.hypot(c.x-px,c.y-py)<=radius;
    }
    if(hit(fx.beacon,0,.41))return goal;
    if(goal.id==='dyer'&&hit(family.dyer.root,1.04,.81))return goal;
    if(goal.id==='tree'&&hit(family.mule.body,.8,.94))return goal;
    if(goal.id==='stage'&&hit(family.singer.root,1.01,.83))return goal;
    return relics.find((item,i)=>!(p.finds&(1<<i))&&hit(fx.bits[i],0,.5));
  }
  function size(){
    width=canvas.clientWidth;height=canvas.clientHeight;
    camera.aspect=width/height;
    camera.fov=camera.aspect<.655?56:49;
    camera.updateProjectionMatrix();
    r.setPixelRatio(sceneRatio(width,height,devicePixelRatio,compact));
    r.setSize(width,height,false);
  }
  function draw(frame){
    const {time,dt,jump,quiet,control,performance,sceneTime}=frame;
    if(!compact&&!quiet&&slow(dt)){
      compact=true;width=0;
    }
    const changed=width!==canvas.clientWidth||height!==canvas.clientHeight;
    if(changed)size();
    const y=altitude(p.x,p.z);
    family.pose(frame);
    center.set(p.x,y+.896+jump*.82,p.z);
    const arrival=quiet||control.moved?1:smooth(opening/1.74);
    opening+=dt;
    const duration=quiet||!dt?1:ease(6.71,dt);
    callout+=((performance?1:0)-callout)*duration;
    const course=control.yaw+.157*(1-arrival);
    const pitch=clamp(control.pitch+.28*(1-arrival)-.055*callout,.128,1.26);
    const length=(small?5.76:6.08)*control.zoom+(1-arrival)*2.62;
    const distance=length*Math.cos(pitch);
    const lift=quiet?0:Math.sin(time*9)*.016*clamp(frame.speed/3);
    const bob=quiet?0:.027*Math.sin(time*2.15);
    aim.set(p.x,y+.87+jump*.24+lift,p.z);
    eye.set(aim.x-Math.sin(course)*distance,aim.y+length*Math.sin(pitch)+bob,
      aim.z+Math.cos(course)*distance);
    // At the curtain call the camera makes a short, ground-level arc toward the stage.
    if(callout>.001){
      const swing=quiet?0:Math.sin(sceneTime*.73)*.67;
      eye.lerp(vector.set(swing,3.1,small?-57.95:-59.42),callout);
      aim.lerp(vector.set(0,small?3.54:3.779,-68.3),callout);
    }
    eye.y=Math.max(eye.y,altitude(eye.x,eye.z)+.51);
    camera.position.copy(eye);
    camera.lookAt(aim);
    camera.rotation.reorder('YXZ');
    camera.rotation.x+=(.111-.029*(1-arrival))*(1-callout);
    const late=[0,.18,.33,.52,.95][p.phase];
    light+=(late-light)*(quiet?1:ease(1.26,dt));
    bridge=p.phase<3?0:quiet?1:clamp(bridge+dt*.51);
    const refresh=sky.update(camera,light,quiet?0:time)||changed;
    r.shadowMap.needsUpdate=refresh;
    hill.update(quiet?0:time,bridge,camera.position.z);
    footlights.intensity=light*11+callout*(10+(quiet?0:1.6*Math.sin(sceneTime*Math.PI*4)));
    footlights.color.set(performance&&frame.choice===0?0xffecdd:0xffd295);
    kit.focus(camera,performance?null:center,canvas,refresh);
    fx.update(frame,camera);
    branch(frame.crop,quiet?0:time,width,height);
    r.render(scene,camera);
  }
  // One full-resolution frame, independently of the adaptive play resolution.
  function still(extract){
    const ratio=r.getPixelRatio();
    const scale=Math.min(2400/Math.max(width,height),Math.sqrt(2700000/(width*height)));
    function render(value){
      r.setPixelRatio(value);
      kit.focus(camera,callout>=.99?null:center,canvas,false);
      r.render(scene,camera);
    }
    try{
      render(scale);
      return extract(canvas);
    }finally{render(ratio);}
  }
  function dispose(){
    disposeScene(scene);
    r.dispose();
  }
  return {draw,still,point,select,dispose,get litBridge(){return bridge===1;}};
}
