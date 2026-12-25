import {
  ACESFilmicToneMapping, DirectionalLight, EquirectangularReflectionMapping, HemisphereLight,
  Mesh, OrthographicCamera, PCFShadowMap, Scene, Vector3, WebGLRenderer, type Texture,
} from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {movement} from './music-box-model';
import {drawPlan, paperImage, wheel, type Frame} from './music-box-paper';
import {rows} from './music-box-score';

export function mountBox(host: HTMLElement, notes: number[]) {
  let alive=true;
  let current: Frame = {position:0, pitch:-1, age:0, motion:true};
  let paper=paperImage(notes);
  let canvas=document.createElement('canvas');
  let plan: CanvasRenderingContext2D | null = null;
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  const scene=new Scene();
  const camera=new OrthographicCamera(-1,1,1,-1,1,700);
  let model: ReturnType<typeof movement> | undefined;
  let renderer: WebGLRenderer | undefined;
  let reflection: Texture | undefined;
  const dial={x:0,y:0,scale:1};
  const sun=new DirectionalLight(0xfff1ce,2.44);
  const ambient=new HemisphereLight(0xfff4ed,0x99aeae,1.68);
  let width=0, height=0;

  function pose() {
    if (!alive || !width || !height || document.hidden) return;
    if (renderer && model) {
      model.update(current);
      renderer.render(scene,camera);
    } else if (plan) {
      plan.clearRect(0,0,canvas.width,canvas.height);
      const scale=Math.min(canvas.width/148,canvas.height/110);
      plan.save();
      plan.translate(canvas.width/2,canvas.height/2);
      plan.scale(scale,scale);
      drawPlan(plan,paper,current,rows[current.pitch]);
      plan.restore();
    }
  }

  function fit() {
    width=host.clientWidth;
    height=host.clientHeight;
    if (!width || !height) return;
    const dpr=Math.min(devicePixelRatio||1,2.5,1600/Math.max(width,height));
    const scale=Math.min(width/148,height/110);
    dial.scale=scale;
    if (renderer && model) {
      renderer.setDrawingBufferSize(width,height,dpr);
      camera.right=width/2/scale;
      camera.left=-camera.right;
      camera.top=height/2/scale;
      camera.bottom=-camera.top;
      camera.updateProjectionMatrix();
      // Project the axle into the same CSS pixel space as the drag.
      const center=model.frame.localToWorld(new Vector3(wheel.x,wheel.y,wheel.knobHeight)).project(camera);
      dial.x=(1+center.x)*width/2;
      dial.y=(1-center.y)*height/2;
    } else {
      canvas.width=Math.round(width*dpr);
      canvas.height=Math.round(height*dpr);
      dial.x=width/2+wheel.x*scale;
      dial.y=height/2-wheel.y*scale;
    }
    pose();
  }

  function unload() {
    canvas.removeEventListener('webglcontextlost', lost);
    model?.frame.traverse(item => {
      if (!(item instanceof Mesh)) return;
      item.geometry.dispose();
      item.material.map?.dispose();
      item.material.dispose();
    });
    if (model) scene.remove(model.frame);
    model=undefined;
    sun.shadow.dispose();
    reflection?.dispose();
    scene.environment=null;
    renderer?.dispose();
    renderer?.forceContextLoss();
    renderer=undefined;
  }

  function showPlan() {
    canvas.dataset.light='paper';
    plan=canvas.getContext('2d');
    canvas.setAttribute('aria-hidden','true');
    host.replaceChildren(canvas);
    fit();
  }

  function lost(e:Event) {
    e.preventDefault();
    unload();
    canvas=document.createElement('canvas');
    showPlan();
  }

  if (gl) {
    renderer=new WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
    renderer.toneMapping=ACESFilmicToneMapping;
    renderer.toneMappingExposure=.74;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=PCFShadowMap;
    canvas.addEventListener('webglcontextlost',lost);
    canvas.dataset.light='warm';
    canvas.setAttribute('aria-hidden','true');
    host.replaceChildren(canvas);
    camera.position.z=260;
    camera.updateMatrixWorld();
    model=movement(paper);
    model.frame.rotation.set(-.62,-.24,.04);
    model.frame.position.y=2;
    sun.position.set(-86,92,154);
    sun.castShadow=true;
    Object.assign(sun.shadow.camera,{top:80,bottom:-80,left:-90,right:90,near:98,far:293});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(1024,1024);
    sun.shadow.normalBias=.06;
    sun.shadow.bias=-.00038;
    const rim=new DirectionalLight(0xb8faff,1.24);
    rim.position.set(90,-17,43);
    scene.add(ambient,sun,rim,model.frame);
    fit();
    new HDRLoader().load('/assets/porcelain/studio-small-08.hdr',texture=>{
      if (!renderer) { texture.dispose(); return; }
      texture.mapping=EquirectangularReflectionMapping;
      reflection=texture;
      scene.environment=reflection;
      scene.environmentRotation.y=1.24;
      scene.environmentIntensity=.67;
      ambient.intensity=.31;
      sun.intensity=1.98;
      canvas.dataset.light='studio';
      pose();
    }, undefined, ()=>{ if(renderer) canvas.dataset.light='daylight'; });
  } else showPlan();

  const observer=new ResizeObserver(fit);
  observer.observe(host);
  document.addEventListener('visibilitychange',pose);
  return {
    // Invert the two projected axes of the tilted crank. Even the far arc
    // of the grip tracks the finger; the flat fallback has no foreshortening.
    point(clientX:number,clientY:number) {
      const rect=host.getBoundingClientRect();
      const dx=(clientX-rect.left-dial.x)/dial.scale;
      const dy=(clientY-rect.top-dial.y)/dial.scale;
      if(!model)return {x:dx,y:dy};
      const m=model.frame.matrixWorld.elements;
      const det=m[0]*m[5]-m[4]*m[1];
      return {x:(m[5]*dx+m[4]*dy)/det,y:(m[1]*dx+m[0]*dy)/det};
    },
    draw(next:Frame) {
      const still=!next.motion && !current.motion && next.pitch===current.pitch && next.position===current.position;
      current=next;
      if(!still)pose();
    },
    tune(next:number[]) {
      if (notes===next) return;
      notes=next;
      paper=paperImage(notes);
      if (model) {
        model.paper.image=paper;
        model.paper.needsUpdate=true;
      }
      pose();
    },
    destroy() {
      alive=false;
      observer.disconnect();
      document.removeEventListener('visibilitychange',pose);
      unload();
      canvas.remove();
    },
  };
}
