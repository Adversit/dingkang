import {Box3,Vector3,Mesh,Matrix4,Quaternion} from 'three';
import {layerPose} from '../gift-motion';
import {giftStage} from '../gift-stage';
import type {Clip} from '../project';

export type View={spin:number;pitch:number;progress:number};

// Fit the projected corners of individual parts. The lid moves behind the base and
// expands the axis-aligned bounds of the carton unevenly as the user orbits it.
export function lightTable(canvas:HTMLCanvasElement,gl:WebGL2RenderingContext,image:HTMLImageElement|undefined,
                          pins:HTMLElement[],lost:()=>void){
  const stage=giftStage(canvas,gl,image,lost);
  const {renderer,camera,pack,strip,scene}=stage;
  stage.key.position.set(-1.8,9,2.8);
  stage.key.shadow.radius=11;
  stage.plane.material.opacity=.12;
  const fruit=pack.tray.children.filter(node=>node.name.startsWith('Jujubes_')||node.name==='Stems');
  const insert=pack.tray.children.filter(node=>['Gilded_dividers','Insert','Pleated_paper_cups','Paper_shade'].includes(node.name));
  const corners:{object:Mesh,points:Vector3[]}[]=[];
  pack.product.traverse(object=>{
    if(!(object instanceof Mesh))return;
    object.geometry.computeBoundingBox();
    const {min,max}=object.geometry.boundingBox;
    const points=[];
    for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z])points.push(new Vector3(x,y,z));
    corners.push({object,points});
  });
  const inverse=new Quaternion(),viewMatrix=new Matrix4(),partMatrix=new Matrix4();
  const bounds=new Box3(),point=new Vector3(),center=new Vector3();
  const tanY=Math.tan(camera.fov*Math.PI/360);
  let w=1,h=1;
  function resize(width:number,height:number,ratio:number) {
    w=width;h=height;
    renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
  }
  function paint(clip:Clip,{spin,pitch,progress}:View,cutout=false) {
    stage.plane.visible=stage.shadow.visible=!cutout;
    pack.finish(clip);
    const {cap,fruit:rise,cups}=layerPose(progress);
    pack.placeLid(cap);
    for(const node of fruit)node.position.y=rise;
    for(const node of insert)node.position.y=cups;
    pack.product.updateMatrixWorld();
    camera.position.setFromSphericalCoords(1,Math.PI/2-pitch,spin);
    camera.lookAt(0,0,0);
    strip.position.set(3.8*Math.cos(spin+.92),2.52,4);
    strip.intensity=1.24;
    inverse.copy(camera.quaternion).invert();
    viewMatrix.makeRotationFromQuaternion(inverse);
    bounds.makeEmpty();
    for(const {object,points} of corners){
      partMatrix.multiplyMatrices(viewMatrix,object.matrixWorld);
      for(const p of points)bounds.expandByPoint(point.copy(p).applyMatrix4(partMatrix));
    }
    bounds.getCenter(center);
    const showPins=progress>1.97&&pitch<.51&&w>=300&&h>270;
    const gutter=showPins&&!cutout?Math.min(w*.18,116):0;
    const span=Math.max((bounds.max.x-center.x)/(camera.aspect*(1-gutter/w)),bounds.max.y-center.y);
    center.z=bounds.max.z+span/(tanY*.935);
    center.x+=gutter/w*tanY*camera.aspect*(center.z-bounds.max.z);
    camera.position.copy(center.applyQuaternion(camera.quaternion));
    camera.updateMatrixWorld();
    renderer.render(scene,camera);
    pins[0].parentElement!.hidden=!showPins;
    if(showPins){
      [cap.y,.29+rise,.22+cups,.17].forEach((height,i)=>{
        const p=point.set(0,height,0).project(camera);
        const elem=pins[i];
        elem.style.top=Math.round(Math.max(20,Math.min(h-20,(1-p.y)*h/2)))+'px';
        elem.style.left=Math.round(Math.min(w-elem.offsetWidth-5,w*.835))+'px';
      });
    }
  }
  return {paint,resize,dispose:stage.dispose};
}
