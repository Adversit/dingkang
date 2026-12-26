import * as T from 'three';
import {surface} from './gift-art';
import {makePackage} from './gift-model';

export function giftStage(canvas:HTMLCanvasElement,gl:WebGL2RenderingContext,
                          image:HTMLImageElement|undefined,onLost:()=>void) {
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const pack=makePackage(image);
  const scene=new T.Scene();
  pack.product.traverse(node=>{
    if(node instanceof T.Mesh) {
      node.castShadow=true;
      node.receiveShadow=true;
    }
  });
  const plane=new T.Mesh(new T.PlaneGeometry(32,32),new T.ShadowMaterial({opacity:.19}));
  plane.rotation.x=-Math.PI/2;plane.position.y=-.002;
  plane.receiveShadow=true;
  const shade=surface(384,384);
  shade.shadowBlur=18;
  shade.shadowColor='#100603';
  shade.fillStyle='#100603';
  shade.fillRect(51,51,282,282);
  const shadow=new T.Mesh(new T.PlaneGeometry(3,3),
    new T.MeshBasicMaterial({map:new T.CanvasTexture(shade.canvas),transparent:true,opacity:.71,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.set(.049,-.0008,-.053);
  const key=new T.DirectionalLight(0xffebd3,2.33);
  key.position.set(-3,7,3.1);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-3.1,right:3.1,bottom:-3.23,top:3.23,near:2,far:16});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1024,1024);
  key.shadow.bias=-.00016;key.shadow.normalBias=.009;key.shadow.radius=7;
  const edge=new T.DirectionalLight(0xffc274,1.85);
  edge.position.set(5.5,2,-4.6);
  const strip=new T.DirectionalLight(0xfff2d4,1.2);
  scene.add(pack.product,plane,shadow,key,edge,strip,new T.HemisphereLight(0xfff6eb,0xb67d57,1.22));

  const camera=new T.PerspectiveCamera(25,1,.05,40);
  canvas.addEventListener('webglcontextlost',onLost);
  return {pack,scene,renderer,camera,strip,plane,key,shadow,dispose(){
    canvas.removeEventListener('webglcontextlost',onLost);
    shadow.geometry.dispose();shadow.material.map?.dispose();shadow.material.dispose();
    pack.dispose();plane.geometry.dispose();plane.material.dispose();key.shadow.dispose();
    renderer.dispose();renderer.forceContextLoss();
  }};
}
