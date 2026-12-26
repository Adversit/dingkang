import * as T from 'three';
import {readImage} from './image';
import type {Clip, Painter} from './project';
import {coverPrint, legend, spotlight, stock, surface} from './gift-art';
import {ease} from './gift-motion';
import {makePackage, modelFile} from './gift-model';

function overhead(image?:HTMLImageElement):Painter {
  const face=surface(1024,1024);
  let design='';
  return (c,t,clip)=>{
    const {x,y,s}=spotlight(c,t,clip);
    const key=clip.seed+clip.accent;
    if(key!==design){coverPrint(face,clip,image);design=key;}
    const {gold,shade,paper}=stock(clip);
    const lift=ease(1.95,4.98,t);
    const wide=clip.portrait;
    const size=s*(.72-.24*lift+.2*(1-ease(0,1.86,t)));
    c.save();c.translate(x,y);c.scale(size,size);
    c.save();c.translate(.184*lift,.184*lift);c.rotate(.095);
    c.shadowColor='#060b0ce0';c.shadowBlur=s*.027;
    c.fillStyle=paper;c.fillRect(-.5,-.5,1,1);
    c.shadowBlur=0;c.fillStyle=gold;c.fillRect(-.47,-.47,.94,.94);
    for(let i=0;i<16;i++) {
      const px=(i%4-1.5)*.233,py=(Math.floor(i/4)-1.5)*.233;
      c.fillStyle=shade;c.fillRect(px-.112,py-.112,.224,.224);
      c.save();c.translate(px,py);c.rotate(Math.sin(i)*.26);
      const red=c.createRadialGradient(-.03,-.037,0,0,0,.09);
      red.addColorStop(0,'#ffb765');red.addColorStop(.21,'#c34b25');red.addColorStop(1,'#611306');
      c.fillStyle=red;c.beginPath();c.ellipse(0,0,.076,.094,0,0,2*Math.PI);c.fill();c.restore();
    }
    c.restore();
    c.translate((wide?-.27:-.30)*lift,-.29*lift);
    c.rotate(.095-.26*lift);
    c.shadowColor='#060b0cd9';c.shadowBlur=s*.026;
    c.drawImage(face.canvas,-.51,-.51,1.02,1.02);
    c.restore();
    legend(c,t,clip);
  };
}

export async function createGift(src:string|undefined,onLost:()=>void) {
  const image=src?await readImage(src):undefined;
  const model=(clip:Clip,signal:AbortSignal,report:(ratio:number)=>void)=>modelFile(clip,image,signal,report);
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:true});
  if(!gl)return {paint:overhead(image),mode:'flat' as const,model};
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
  const paint:Painter=(c,t,clip)=>{
    const {width:w,height:h}=c.canvas;
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);
    const {x,y,s,view}=spotlight(c,t,clip);
    pack.finish(clip);
    pack.pose(t);
    const {theta,angle,height,target}=view;
    const arc=ease(4.5,5.62,t);
    strip.position.set(2.8-arc*5,2,4.82);
    strip.intensity=1.05+Math.sin(Math.PI*arc)*1.35;
    const distance=h*height/(2*s*Math.tan(camera.fov*Math.PI/360));
    const center=new T.Vector3(...target);
    camera.position.setFromSphericalCoords(distance,Math.PI/2-angle,theta).add(center);
    camera.lookAt(center);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=1-2*x/w;
    camera.projectionMatrix.elements[9]=2*y/h-1;
    renderer.render(scene,camera);
    c.drawImage(canvas,0,0,w,h);
    legend(c,t,clip);
  };
  return {paint,mode:'three' as const,model,dispose(){
    canvas.removeEventListener('webglcontextlost',onLost);
    shadow.geometry.dispose();shadow.material.map?.dispose();shadow.material.dispose();
    pack.dispose();plane.geometry.dispose();plane.material.dispose();key.shadow.dispose();
    renderer.dispose();renderer.forceContextLoss();
  }};
}
