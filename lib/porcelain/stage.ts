import {
  ACESFilmicToneMapping, AdditiveBlending, BufferGeometry, CanvasTexture, CircleGeometry,
  CylinderGeometry, DirectionalLight, EquirectangularReflectionMapping, Float32BufferAttribute,
  Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera,
  Points, PointsMaterial, RingGeometry, Scene, WebGLRenderer, type Texture,
} from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { makePottery, release, retune } from './glaze';
import { canvas } from './painting';
import { project, type View } from './project';
import type { Recipe } from './recipe';

export type Light = 'studio' | 'daylight' | 'simple';
export type Stage = ReturnType<typeof openStage>;

const radius = .099;
const standHeight = .0115;
const photoSize = 1200;

function pedestal() {
  const base=new Group();
  const brass=new MeshStandardMaterial({color:0xe7aa59,roughness:.32,metalness:.78});
  const stone=new MeshStandardMaterial({color:0x0b1720,roughness:.4,metalness:.18});
  const table=new Mesh(new CylinderGeometry(radius,radius*.98,.006,160),stone);
  table.position.y=-.0031;
  base.add(table);
  const foot=new Mesh(new CylinderGeometry(radius*.92,radius*.94,.005,160),stone);
  foot.position.y=-standHeight+.0025;
  base.add(foot);
  const seam=new Mesh(new CylinderGeometry(radius*.988,radius*.97,.0012,160),brass);
  seam.position.y=-.006;
  base.add(seam);
  for(const r of [.054,.083,.086,.098]) {
    const ring=new Mesh(new RingGeometry(r-.0005,r,192),brass);
    ring.rotation.x=-Math.PI/2;
    base.add(ring);
  }
  const shade=canvas(256,256);
  const gradient=shade.createRadialGradient(128,128,48,128,128,128);
  gradient.addColorStop(0,'#000');
  gradient.addColorStop(.52,'#000b');
  gradient.addColorStop(1,'#0000');
  shade.fillStyle=gradient;
  shade.fillRect(0,0,256,256);
  const contact=new Mesh(new CircleGeometry(.066,96),new MeshBasicMaterial({
    map:new CanvasTexture(shade.canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
  }));
  contact.rotation.x=-Math.PI/2;
  base.add(contact);
  return base;
}

function sparks() {
  const buffer = new Float32Array(210*3);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(buffer,3));
  const stamp=canvas(64,64);
  const glow=stamp.createRadialGradient(32,32,0,32,32,32);
  glow.addColorStop(0,'#ffffff');
  glow.addColorStop(.16,'#ffefa3ee');
  glow.addColorStop(.3,'#feb43880');
  glow.addColorStop(1,'#fe740000');
  stamp.fillStyle=glow;
  stamp.fillRect(0,0,64,64);
  const material=new PointsMaterial({
    size:.0036,map:new CanvasTexture(stamp.canvas),sizeAttenuation:true,
    transparent:true,blending:AdditiveBlending,depthWrite:false,
  });
  const motes = new Points(geometry,material);
  motes.frustumCulled=false;
  return motes;
}

export function openStage(mount:HTMLElement, initial:Recipe, moving:boolean, report:(light:Light)=>void) {
  let recipe=initial;
  let motion=moving;
  const mesh=makePottery(recipe);
  const world=new Scene();
  const camera=new OrthographicCamera(-1,1,1,-1,.025,1.5);
  const base=pedestal();
  const dust=sparks();
  const ambient=new HemisphereLight(0xe8f6ff,0xe7bf94,1.02);
  const key=new DirectionalLight(0xffecd2,1.78);
  key.position.set(-.7,1.25,1);
  const edge=new DirectionalLight(0xa6e2ff,1.32);
  edge.position.set(.92,.54,-1);
  const kick=new DirectionalLight(0xffc879,.9);
  kick.position.set(-1,.12,-.45);
  world.add(base,dust,mesh,ambient,key,edge,kick);
  let element=document.createElement('canvas');
  let renderer: WebGLRenderer|undefined;
  let environment:Texture|undefined;
  let disposed=false;
  let spin=0, incline=0;
  let zoom=false, dragging=false;
  let frame=0, lastPaint=0;
  let strike=-1, lastStrike=-1e4;
  let still=false;
  let paused=document.hidden;
  let born=performance.now();
  let dirty=true;
  let w=0,h=0;
  let phase=0;
  let loading=true;
  let assetFailed=false;
  const dimensions=() => {
    const box=mesh.geometry.boundingBox!;
    return {
      height:Math.round(1000*box.max.y),
      diameter:Math.round(2000*Math.max(box.max.x,box.max.z,-box.min.x,-box.min.z)),
    };
  };

  function view(){
    const bowl=recipe.shape==='bowl';
    const height=mesh.geometry.boundingBox!.max.y;
    const tilt=Math.max(.029,Math.min(1.18,(bowl?.49:.135)+incline));
    const bounds=(bowl?.195:height*1.34)*(1+Math.sin(tilt*.7)*.052);
    const minimumWidth=bowl?.242:height*1.014;
    const span=Math.max(bounds,minimumWidth*h/w)/(zoom?1.43:1);
    const sway=motion&&!still&&!dragging?Math.sin(phase*.46)*.162:0;
    return {span,center:height*(bowl?.52:.478),yaw:spin+sway,tilt};
  }

  function standScale() {
    return recipe.shape === 'bowl' ? 1.24 : 1;
  }

  // Orthographic height of the current silhouette seen at this tilt and yaw.
  // Include the whole turntable, even when the live view is zoomed into a detail.
  function portrait(): View {
    const {yaw, tilt} = view();
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(tilt), sx = Math.sin(tilt);
    const edge = radius * standScale();
    const bottom = -edge * sx - standHeight * cx;
    let top = edge * sx;
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const depth = cy * p.getZ(i) - sy * p.getX(i);
      top = Math.max(top, cx * p.getY(i) - sx * depth);
    }
    const span = Math.max(top - bottom, 2 * edge) / .905;
    return {yaw, tilt, span, center: (top + bottom) / (2 * cx)};
  }

  function paint(now:number, photo?:View) {
    if (disposed || paused || !w || !h) return;
    const pose=photo??view();
    dirty=false;
    mesh.rotation.y=pose.yaw;
    if(!renderer) {
      project(element,mesh,pose);
      return;
    }
    const aspect=photo?1:w/h;
    camera.position.set(0,pose.center+.65*Math.sin(pose.tilt),.65*Math.cos(pose.tilt));
    camera.lookAt(0,pose.center,0);
    camera.top=pose.span/2;
    camera.bottom=-camera.top;
    camera.right=camera.top*aspect;
    camera.left=-camera.right;
    camera.updateProjectionMatrix();
    const pulse=photo?0:Math.max(0,1-(now-lastStrike)/870);
    const beat=strike>=0?strike:0;
    const rise=recipe.lens.notes[beat]/7;
    const rScale=standScale();
    base.scale.set(rScale,1,rScale);
    kick.intensity=.92+pulse*1.72;
    dust.visible=!photo&&motion&&!dragging;
    if(dust.visible){
      const position=dust.geometry.getAttribute('position');
      const count=position.count;
      const a=phase*.55;
      dust.material.size=(w/aspect)*.013;
      for(let i=0;i<count;i++){
        const k=(i*137%count)/count;
        const orbit=i<66;
        const angle=orbit ? a*1.18+beat*.79+k*1.82 : i*2.41+a*.3;
        const radius=(orbit?.09+k*.013:.078+(i*39%90)*.0011)*rScale;
        const y=orbit?(pose.center*.35+(.019+.045*rise)*pulse+.038*(1-k)+.017*Math.cos(k*2+a)):
          -.012+((i*73%210)/210+phase*.018)%1*(pose.center*2.45);
        const z=radius*Math.cos(angle);
        position.setXYZ(i,radius*Math.sin(angle),y,orbit&&pulse>0?z:-Math.abs(z));
      }
      position.needsUpdate=true;
      dust.material.opacity=.59+pulse*.34;
    }
    renderer.render(world,camera);
  }

  function animate(now:number){
    frame=0;
    if(paused||disposed)return;
    const continuous=!!renderer&&motion&&!dragging&&(now-born<12000||now-lastStrike<980);
    if(dirty||now-lastPaint>=32) {
      if(continuous)phase+=Math.min(40,now-lastPaint)/1000;
      lastPaint=now;
      paint(now);
    }
    if(continuous)frame=requestAnimationFrame(animate);
  }
  function invalidate(){
    dirty=true;
    if(!frame&&!paused&&!disposed)frame=requestAnimationFrame(animate);
  }
  function fit(){
    w=mount.clientWidth;
    h=mount.clientHeight;
    if(!w||!h)return;
    if(renderer){
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2,1650/Math.max(w,h)));
      renderer.setSize(w,h,false);
    } else {
      const ratio=Math.min(window.devicePixelRatio||1,1.5,1040/Math.max(w,h));
      element.width=Math.ceil(w*ratio);
      element.height=Math.ceil(h*ratio);
    }
    invalidate();
  }
  function install() {
    element.setAttribute('aria-hidden','true');
    mount.replaceChildren(element);
    fit();
  }
  function light() {
    if(!renderer)return;
    const preview=assetFailed?'daylight':loading?'loading':'studio';
    element.dataset.light=preview;
    if(!loading)report(preview==='daylight'?'daylight':'studio');
  }
  function lost(event:Event){
    event.preventDefault();
    element.removeEventListener('webglcontextlost',lost);
    renderer?.dispose();
    renderer=undefined;
    world.environment=null;
    environment?.dispose();
    element=document.createElement('canvas');
    simple();
  }
  function simple(){
    element.dataset.light='simple';
    report('simple');
    still=true;
    install();
  }
  function visibility(){
    paused=document.hidden;
    if(paused){
      cancelAnimationFrame(frame);
      frame=0;
    } else {
      born=performance.now();
      invalidate();
    }
  }
  function fixPosition() {
    if(still)return;
    spin=view().yaw;
    still=true;
  }
  const context=element.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(context){
    renderer=new WebGLRenderer({canvas:element,context,alpha:true,antialias:true});
    renderer.toneMapping=ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.09;
    element.addEventListener('webglcontextlost',lost);
    light();
    install();
    new HDRLoader().load('/assets/porcelain/studio-small-08.hdr', map=>{
      if(!renderer||disposed){map.dispose();return;}
      environment=map;
      map.mapping=EquirectangularReflectionMapping;
      world.environment=map;
      world.environmentRotation.y=1.54;
      world.environmentIntensity=.85;
      ambient.intensity=.42;
      key.intensity=1.28;
      loading=false;
      light();
      invalidate();
    },undefined,()=>{
      if(disposed||!renderer)return;
      assetFailed=true;
      loading=false;
      light();
      invalidate();
    });
  } else simple();

  const observer=new ResizeObserver(fit);
  observer.observe(mount);
  document.addEventListener('visibilitychange',visibility);
  return {
    mesh,
    dimensions,
    update(next: Recipe) {
      if(recipe===next)return;
      if(recipe.shape!==next.shape)incline=0;
      retune(mesh,recipe,next);
      recipe=next;
      invalidate();
    },
    setMotion(on:boolean) {
      if(!on)fixPosition();
      motion=on;
      invalidate();
    },
    hold(pressed:boolean){
      if(pressed)fixPosition();
      dragging=pressed;
      invalidate();
    },
    turn(x:number,y:number){
      fixPosition();
      spin+=x;
      incline=Math.min(.88,Math.max(-.47,incline+y));
      invalidate();
    },
    focus(on:boolean){
      zoom=on;
      invalidate();
    },
    center(){
      spin=0;incline=0;still=true;zoom=false;
      invalidate();
    },
    ring(index:number) {
      strike=index;
      if(motion) lastStrike=performance.now();
      if(renderer)invalidate();
    },
    snapshot(){
      if (!w || !h || paused) throw new Error('请在展台可见时保存纪念卡。');
      const frame = portrait();
      const output = canvas(photoSize, photoSize);
      if (!renderer) {
        project(output.canvas, mesh, frame, radius * standScale());
        return output.canvas;
      }
      // Reuse the loaded HDR and materials. Copy synchronously before the
      // drawing buffer is presented, then repaint the visitor's actual view.
      const ratio = renderer.getPixelRatio();
      const now = performance.now();
      try {
        renderer.setDrawingBufferSize(photoSize, photoSize, 1);
        paint(now, frame);
        output.drawImage(element, 0, 0);
      } finally {
        renderer.setDrawingBufferSize(w, h, ratio);
        paint(now);
      }
      return output.canvas;
    },
    destroy(){
      disposed=true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange',visibility);
      element.removeEventListener('webglcontextlost',lost);
      world.remove(mesh);
      release(mesh);
      const materials=new Set<MeshStandardMaterial|MeshBasicMaterial|PointsMaterial>();
      world.traverse(node=>{
        if(node instanceof Mesh||node instanceof Points) {
          node.geometry.dispose();
          materials.add(node.material);
        }
      });
      for(const material of materials) {
        material.map?.dispose();
        material.dispose();
      }
      environment?.dispose();
      renderer?.dispose();
      renderer?.forceContextLoss();
      element.remove();
    },
  };
}
