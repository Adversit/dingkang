import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3,Euler} from 'three';
import {carton, lidPose, capTime, scaleInMetres, giftView} from '../components/motion-studio/gift-motion.ts';

test('the detached cap clears the box walls and can be read before the reveal',()=>{
  const {width,height,lid,wall,top}=carton;
  assert.ok(lid-2*wall>width);
  assert.ok(Math.abs(lid*scaleInMetres-.224)<1e-12);
  assert.deepEqual(lidPose(0),lidPose(capTime));
  assert.ok(lidPose(capTime).y-top/2>height);
  assert.deepEqual(lidPose(5),lidPose(8));
  assert.ok(lidPose(5).pitch>1.2);
});

test('the cover is above the tray or behind it during the entire turn',()=>{
  const {lid,width,height,skirt}=carton;
  let prev=lidPose(0);
  for(let tick=1;tick<=960;tick++){
    const pose=lidPose(tick/120);
    const {x,y,z,pitch,yaw}=pose;
    const delta=Math.hypot(x-prev.x,y-prev.y,z-prev.z,pitch-prev.pitch,yaw-prev.yaw);
    assert.ok(delta<.031,'continuous motion at '+tick);
    if(yaw||pitch||z){
      const bottom=y-skirt*Math.cos(pitch)-lid/2*Math.sin(pitch);
      const front=z+Math.sin(yaw)*lid/2+Math.cos(yaw)*(Math.cos(pitch)*lid/2+carton.top/2*Math.sin(pitch));
      assert.ok(bottom>0 && (bottom>height||front<-width/2),'no collision at '+tick);
    }
    prev=pose;
  }
});

test('after the opening macro, the lid and tray fit both film formats through every frame',()=>{
  for(const portrait of [false,true]){
    const h=portrait?16:9, w=portrait?9:16;
    const camera=new PerspectiveCamera(25,w/h,.05,40);
    let margin=1, clearTitle=1, edge;
    for(let tick=54;tick<=240;tick++){
      const t=tick/30;
      const {target,theta,angle,u,v,height}=giftView(t,portrait);
      const center=new Vector3(...target);
      const distance=h*height/(18*Math.tan(camera.fov*Math.PI/360));
      camera.position.setFromSphericalCoords(distance,Math.PI/2-angle,theta).add(center);
      camera.lookAt(center);
      camera.updateMatrixWorld();
      camera.projectionMatrix.elements[8]=1-2*u;
      camera.projectionMatrix.elements[9]=2*v-1;
      for(const lid of [true,false]){
        const radius=(lid?carton.lid:carton.width)/2+.002;
        for(const x of [-radius,radius])for(const z of [-radius,radius])
          for(const y of lid?[-carton.skirt,.025]:[0,carton.height]){
            const pos=new Vector3(x,y,z);
            if(lid){
              const p=lidPose(t);
              pos.applyEuler(new Euler(p.pitch,p.yaw,0,'YXZ')).add(new Vector3(p.x,p.y,p.z));
            }
            const projected=pos.project(camera);
            const left=(1+projected.x)/2,top=(1-projected.y)/2;
            const dist=Math.min(left,1-left,top,1-top);
            if(dist<margin){margin=dist;edge={portrait,t,lid,left,top};}
            if(t>=5)clearTitle=Math.min(clearTitle,portrait?.719-top:left-.4);
          }
      }
    }
    assert.ok(margin>.02,JSON.stringify({margin,clearTitle,edge}));
    assert.ok(clearTitle>.005,JSON.stringify({margin,clearTitle,edge}));
  }
});
