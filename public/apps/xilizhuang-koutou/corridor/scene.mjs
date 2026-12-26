import * as T from 'three';
import {makeRelief,releaseScene} from './relief.mjs';
import {airCamera} from './route.mjs';
import {makeKites} from './wings.mjs';
import {mountainSky} from '../fair/horizon.mjs';
import {wayfinding} from './ribbon.mjs';
import {landmarkApproach,makeLandmarks} from './landmarks.mjs';

export function sculpt(canvas,world,atlas,path){
  const mobile=canvas.clientWidth<760;
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'});
  if(!gl)throw Error('当前浏览器无法使用 WebGL 2');
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.autoClear=false;
  renderer.setClearColor(0x000000,0);
  renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene();
  const orbit=new T.OrthographicCamera(-1,1,1,-1,.5,18000);
  const air=new T.PerspectiveCamera(54,1,1,2150);
  const sun=new T.DirectionalLight(0xffe8bf,2.26);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(mobile?1024:2048);
  sun.shadow.bias=-.00009;
  sun.shadow.normalBias=.42;
  sun.position.set(-1400,2100,-950);
  Object.assign(sun.shadow.camera,{near:40,far:5800});
  const sky=new T.HemisphereLight(0xfffaff,0xb6c6df,1.83);
  scene.add(sun,sun.target,sky);
  const mist=new T.Fog(0xffeac2,200,910);
  const dusk={value:0},clock={value:0};
  const dome=mountainSky(dusk,clock,2050,mist);
  const sunrise=new T.Color(0xffeac2),twilight=new T.Color(0x8e95b0);
  const daySun=new T.Color(0xffe8bf),eveningSun=new T.Color(0xffc190);
  const daySky=new T.Color(0xfffaff),eveningSky=new T.Color(0xb3befe);
  scene.add(dome);
  let relief,wings,ribbon,landmarks;
  const {groundAt}=atlas.terrain;
  try{
    relief=makeRelief(scene,world,atlas);
    wings=makeKites();
    ribbon=wayfinding(path,groundAt);
    scene.add(ribbon.group);
    landmarks=makeLandmarks(T,scene,{path},groundAt);
  }catch(error){
    dispose();
    throw error;
  }

  const vector=new T.Vector3();
  let width,height,density,shadowX=Infinity,shadowZ=Infinity,span=0;
  let angle=0;
  function resize(w,h,moving,photo){
    const limit=moving?(mobile?530000:1110000):2190000;
    const ratio=photo?Math.min((h>w?900:1440)/w,Math.sqrt(2400000/(w*h))):Math.min(devicePixelRatio,2,Math.sqrt(limit/(w*h)));
    if(width!==w||height!==h||density!==ratio){
      width=w;height=h;density=ratio;
      renderer.setPixelRatio(density);
      renderer.setSize(w,h,false);
    }
  }
  function drawSubject(subject,view,photo=false){
    resize(view.width,view.height,true,photo);
    renderer.clear();
    renderer.render(subject.scene,subject.camera);
  }
  function draw({view,airborne,game,progress,seconds,moving,evening=false,high=false,photo=false,compose}){
    const {x,z,tilt,yaw,mpp,width:w,height:h}=view;
    resize(w,h,moving,photo);
    const camera=airborne?air:orbit;
    const y=groundAt(x,z);
    let focusX=x,focusZ=z;
    if(airborne){
      const rig=compose?compose(path,groundAt,w/h):airCamera(path,progress,groundAt,!!game,w<h,high,landmarkApproach(progress));
      angle=rig.yaw;
      air.aspect=w/h;
      air.fov=w>h*1.8?46:w<h?63:55;
      air.position.fromArray(rig.eye);
      air.lookAt(...rig.look);
      focusX=rig.look[0];focusZ=rig.look[2];
    }else{
      const reach=9000;
      orbit.top=h*mpp/2;orbit.bottom=-orbit.top;
      orbit.right=w*mpp/2;orbit.left=-orbit.right;
      orbit.position.set(x+Math.sin(yaw)*Math.cos(tilt)*reach,y+Math.sin(tilt)*reach,z+Math.cos(yaw)*Math.cos(tilt)*reach);
      orbit.lookAt(x,y,z);
      angle=yaw;
    }
    camera.updateProjectionMatrix();
    scene.fog=airborne?mist:null;
    dome.visible=airborne;
    dusk.value=evening?.88:0;
    clock.value=seconds;
    if(airborne){
      mist.near=high?410:200;
      mist.far=high?1550:910;
      dome.position.copy(air.position);
      ribbon.follow(progress,game||photo,dusk.value);
    }else ribbon.group.visible=false;
    mist.color.lerpColors(sunrise,twilight,dusk.value);
    sky.color.lerpColors(daySky,eveningSky,dusk.value);
    sky.intensity=1.83-.79*dusk.value;
    sun.color.lerpColors(daySun,eveningSun,dusk.value);
    sun.intensity=2.26-1.37*dusk.value;
    const radius=airborne?490:Math.min(3700,Math.max(155,Math.max(w,h)*mpp*.74));
    if(Math.hypot(focusX-shadowX,focusZ-shadowZ)>span*.3||radius>span*1.24||radius<span*.8){
      shadowX=focusX;shadowZ=focusZ;span=radius;
      sun.target.position.set(focusX,groundAt(focusX,focusZ),focusZ);
      sun.position.set(-1400,2100,-950).add(sun.target.position);
      Object.assign(sun.shadow.camera,{left:-span,right:span,bottom:-span,top:span});
      sun.shadow.normalBias=Math.max(.3,span*.0007);
      sun.shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate=true;
    }
    relief.frame(airborne,airborne?.47:mpp,seconds,camera);
    landmarks.frame({airborne:airborne&&!high,progress,game,seconds,evening});
    renderer.clear();
    renderer.render(scene,camera);
    if(game)wings.draw(renderer,game,w,h,seconds);
    return {angle,project(p,lift=1.4){
      vector.set(p.x,groundAt(p.x,p.z)+lift,p.z).project(camera);
      // The route is painted after WebGL. Hide segments beyond the visible valley.
      if(vector.z>1||vector.z< -1||airborne&&vector.z>.99735)return null;
      return {x:(vector.x+1)*w*.5,y:(1-vector.y)*h*.5};
    }};
  }
  function dispose(){
    landmarks?.dispose();
    wings?.dispose();
    relief?.release();
    releaseScene(scene);
    renderer.dispose();
    if(!gl.isContextLost())renderer.forceContextLoss();
  }
  return {draw,drawSubject,dispose,houses:relief.houses,trees:relief.trees};
}
