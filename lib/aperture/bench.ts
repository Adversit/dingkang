import {OrthographicCamera, Raycaster, Scene, Vector2, WebGLRenderer} from 'three';
import {objective} from './model';
import {projection, type Display, type View} from './pose';

export function createBench(canvas:HTMLCanvasElement,context:WebGL2RenderingContext):Display {
  const renderer=new WebGLRenderer({context,canvas,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  renderer.debug.onShaderError=()=>{throw Error('无法显示镜片镀膜');};
  const camera=new OrthographicCamera(-2,2,2,-2,.1,50);
  camera.position.z=15;
  const scene=new Scene();
  const model=objective();
  scene.add(model.root);
  const ray=new Raycaster();
  const pointer=new Vector2();

  function render(view:View,w:number,h:number) {
    if (canvas.width!==w || canvas.height!==h) renderer.setSize(w,h,false);
    const {groups,x,y,scale,mark}=projection(view,w,h);
    model.set(view);
    model.groups.forEach((g,i)=>g.position.set(0,groups[i].lift,groups[i].z));
    model.root.rotation.set(view.pitch,view.yaw,view.roll,'ZXY');
    model.root.position.set(x,y,0);
    camera.right=w*scale/2;
    camera.left=-camera.right;
    camera.top=h*scale/2;
    camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    return mark;
  }

  function select(x:number,y:number) {
    ray.setFromCamera(pointer.set(2*x-1,1-2*y),camera);
    const first=ray.intersectObjects(model.groups,true)[0]?.object;
    return first ? model.groups.findIndex(g=>first.parent===g)+1 : 0;
  }
  function dispose() {
    model.dispose();
    renderer.dispose();
  }
  return {render,select,dispose};
}
