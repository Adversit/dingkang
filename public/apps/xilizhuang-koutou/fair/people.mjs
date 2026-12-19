import * as T from 'three';
import {H,W,people,pixels} from './people-art.mjs';

const TAU=Math.PI*2;
const stepSize=TAU/20;

// Round a camera-relative bearing to eight poses, with a small dead band at the seam.
export function facing(yaw,previous) {
  const angle=Math.atan2(Math.sin(yaw),Math.cos(yaw));
  if(previous!==undefined) {
    const change=angle-previous*Math.PI/4;
    if(Math.abs(Math.atan2(Math.sin(change),Math.cos(change)))<.452)return previous;
  }
  const side=Math.round(angle*4/Math.PI);
  return side===-4 ? 4 : side||0;
}

export function villager(scene,role,x,z,height,angle=0) {
  const body=new T.Group();
  body.position.set(x,0,z);
  body.rotation.y=angle;
  const canvas=document.createElement('canvas');
  canvas.width=W;canvas.height=H;
  const context=canvas.getContext('2d');
  const frame=context.createImageData(W,H);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.magFilter=T.NearestFilter;
  const mat=new T.SpriteMaterial({map,alphaTest:.45,transparent:false});
  const sprite=new T.Sprite(mat);
  const unit=height/(H-6);
  sprite.scale.set(W*unit,H*unit,1);
  sprite.center.set(.5,3/H);
  body.add(sprite);
  scene.add(body);
  let time=people.indexOf(role)*.89,dir,step=0,pose='idle',last='';
  const shift=role==='guest'?1:1.17;
  function update(dt,bearing,dusk,meeting) {
    const {position,rotation}=body;
    const travelled=Math.hypot(position.x-x,position.z-z);
    x=position.x;z=position.z;
    const walk=dt>0&&pose==='walk'&&travelled>0&&travelled<.91;
    if(walk) {
      // Lengthen the stride at a run. Don't run the animation during a scene cut.
      const stride=1.49+Math.min(1.5,Math.max(0,travelled/dt-2.14)*.46);
      step=(step+TAU*travelled/stride)%TAU;
    }
    time+=dt;
    dir=meeting?0:facing(rotation.y-bearing,dir);
    const blink=dt>0&&time%(3.65*shift)<.142;
    const action=pose==='emote-yes'||meeting||role==='singer';
    const gesture=dt>0&&action?Math.round(1.5+1.49*Math.sin(time*(meeting?3.53:6.27))):0;
    const breath=dt>0&&Math.sin(time*2.81*shift)>.38?-1:0;
    const strideFrame=walk?Math.round(step/stepSize):-1;
    const code=[dir,strideFrame,+blink,walk?0:breath,gesture].join();
    mat.color.setRGB(1-dusk*.25,1-dusk*.28,1-dusk*.09);
    if(code!==last){
      pixels(frame.data,role,{dir,step:walk?strideFrame*stepSize:0,walk,blink,breath,gesture});
      context.putImageData(frame,0,0);
      map.needsUpdate=true;
      last=code;
    }
  }
  return {body,role,play(name){pose=name;},update};
}
