import * as T from 'three';
import {makeCharm as swallow} from './charms/swallow.mjs';
import {makeCharm as carp} from './charms/carp.mjs';
import {makeCharm as deer} from './charms/deer.mjs';
import {framing} from './viewfinder-rules.mjs';
import {releaseScene} from './relief.mjs';

const makers={swallow,carp,deer};

// Each stop uses a still from the live terrain camera. The sky ornaments
// move in their own frustum, so the GPU never redraws 15,685 trees per beat.
export function viewfinderScene() {
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(36,1,.1,12);
  camera.position.z=4;
  const sky=document.createElement('canvas');
  const surface=sky.getContext('2d',{alpha:false});
  if(!surface)throw Error('无法打开取景底片');
  const background=new T.CanvasTexture(sky);
  background.colorSpace=T.SRGBColorSpace;
  scene.background=background;
  const sun=new T.DirectionalLight(0xffead5,2.24);
  sun.position.set(-4,6,4);
  const rim=new T.DirectionalLight(0xc2edff,2.3);
  rim.position.set(2,3,-3);
  const fill=new T.HemisphereLight(0xfff6e5,0xffd7bf,1.35);
  scene.add(sun,rim,fill);
  const dust=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),32);
  const point=new T.Object3D();
  dust.frustumCulled=false;
  scene.add(dust);
  let figure,sight,frustum,scale;
  function prepare(next,w,h,land){
    if(sight!==next){
      if(figure){
        scene.remove(figure.group);releaseScene(figure.group);
      }
      figure=makers[next.id](T);
      scene.add(figure.group);sight=next;
      dust.material.color.set(sight.tint);
      rim.color.set(sight.evening?0x8cceff:0xc2edff);
    }
    if(sky.width!==land.width||sky.height!==land.height)background.dispose();
    sky.width=land.width;sky.height=land.height;
    surface.drawImage(land,0,0);
    // The night stop is lit with a deeper blue than the sunset stop.
    const night=next.id==='deer';
    const grad=surface.createLinearGradient(0,0,0,sky.height);
    grad.addColorStop(0,night?'#111b5d88':'#30194b09');
    grad.addColorStop(.45,night?'#0929483d':'#20163808');
    grad.addColorStop(1,night?'#07192bbd':'#1b253e3a');
    surface.fillStyle=grad;surface.fillRect(0,0,sky.width,sky.height);
    background.needsUpdate=true;
    frustum=framing(w,h);
    scale=8*Math.tan(camera.fov*Math.PI/360)/h;
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    figure.group.scale.setScalar(frustum.radius*scale*.827);
  }
  function pose(t,offset){
    const {y,radius,range}=frustum;
    figure.pose(t);
    const x=range*offset*scale;
    const bob=.075*Math.sin(t*2.1);
    const top=(camera.position.z*Math.tan(Math.PI*camera.fov/360)-y*scale);
    figure.group.position.set(x,top+radius*scale*bob,0);
    figure.group.rotation.set(.018*Math.cos(t),.14*Math.sin(1.5*t)-.185*offset,.047*Math.sin(2.7*t));
    for(let i=0;i<dust.count;i++){
      const a=i*2.39996+t*.249;
      const d=radius*scale*(.78+.105*(i%9));
      const size=.012+.01*Math.sin(t*3.4+i*12.06);
      point.position.set(x*.84+d*Math.cos(a),top+d*Math.sin(a),-.48+.29*Math.cos(i));
      point.rotation.set(a,t*.61,.13);
      point.scale.set(size*.72,size*1.55,size*.64);
      point.updateMatrix();dust.setMatrixAt(i,point.matrix);
    }
    dust.instanceMatrix.needsUpdate=true;
  }
  return {scene,camera,prepare,pose,dispose(){
    background.dispose();releaseScene(scene);
    sky.width=sky.height=0;
  }};
}
