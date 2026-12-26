import type * as Three from 'three';
import {modules,type ModuleCategory,type HubModule} from './catalog';
import {cozyPin,cozyRoomArt} from './cozy-room-art';
import {COZY_ART_ASPECT,cozyBuildings,cozyIslandArt,cozyIslandLights,type ArtPolygon} from './cozy-world';
import {createArtMaterial,createAtmosphere,createWaterMask,type Atmosphere} from './cozy-atmosphere';

const TAP_RADIUS=22; // CSS pixels

type SceneState={motion:boolean;disabled:boolean;lamplit:boolean};
type SceneOptions={project?:(centerX:number,centerY:number,scale:number,pinLimit:number)=>void;state:()=>SceneState;select:(category:ModuleCategory)=>void;preview?:(category:ModuleCategory)=>void;transition?:(busy:boolean)=>void;hover:(category:ModuleCategory|null)=>void;hoverModule:(module:HubModule|null)=>void;launch:(module:HubModule)=>void;context?:(available:boolean)=>void;fail:()=>void};
export type CozySceneController={readonly contextAvailable:boolean;dispose:()=>void;update:()=>void;highlight:(category:ModuleCategory|null)=>void;setSelected:(category:ModuleCategory|null)=>void;highlightModule:(id:string|null)=>void;enter:(category:ModuleCategory|null,immediate?:boolean)=>void;rotate:(delta:number)=>void};
type Hotspot={mesh:Three.Mesh;glow:Three.Mesh;halo?:Three.Mesh;center:readonly[number,number];weight:number;target:number;category?:ModuleCategory;moduleId?:string;pin?:boolean};
type ArtLayer={group:Three.Group;material:Three.ShaderMaterial;atmosphere:Atmosphere;hotspots:Hotspot[];opacity:number;texture:Three.Texture};

/** Fixed-view 2.5D: authored environment art, polygon depth layers and local real-time effects. */
export async function createCozyScene(host:HTMLElement,options:SceneOptions):Promise<CozySceneController>{
  const T=await import('three');
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;renderer.setClearColor('#e9e9dd',0);
  const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');host.appendChild(canvas);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,.52,-.52,.01,10);camera.position.z=3;
  const waterMask=createWaterMask(T),textureLoader=new T.TextureLoader(),reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const layers=new Set<ArtLayer>(),roomPromises=new Map<ModuleCategory,Promise<ArtLayer>>();
  let alive=true,raf=0,lastTime=0,time=0,lastDraw=0,room:ArtLayer|null=null,roomCategory:ModuleCategory|null=null,selected:ModuleCategory|null=null,hoverCategory:ModuleCategory|null=null,hoverId:string|null=null;
  let busy=false,loading=false,visible=true,contextLost=false;
  const setBusy=(value:boolean)=>{if(busy!==value){busy=value;options.transition?.(value);}};
  let transition=0,transitionTarget=0,transitionNonce=0,viewU=.5,targetViewU=.5,parallaxX=0,parallaxY=0,targetParallaxX=0,targetParallaxY=0;
  let dragging:{id:number;x:number;y:number;view:number;moved:boolean}|null=null;
  let sceneReady=false;
  const lost=(event:Event)=>{event.preventDefault();contextLost=true;dragging=null;if(sceneReady)update();options.context?.(false);};
  const restored=()=>{contextLost=false;if(sceneReady){resize();update();options.context?.(true);}};
  canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);
  const drawable=()=>alive&&visible&&!contextLost&&!document.hidden;
  const animationAllowed=()=>options.state().motion&&!reduced.matches&&drawable();
  const point=(u:number,v:number,z=0)=>new T.Vector3((u-.5)*COZY_ART_ASPECT,.5-v,z);
  const shapeGeometry=(polygon:ArtPolygon)=>{const shape=new T.Shape();polygon.forEach(([u,v],i)=>{const p=point(u,v);if(i)shape.lineTo(p.x,p.y);else shape.moveTo(p.x,p.y);});shape.closePath();const geometry=new T.ShapeGeometry(shape);const position=geometry.attributes.position,uv=new Float32Array(position.count*2);for(let i=0;i<position.count;i++){uv[i*2]=position.getX(i)/COZY_ART_ASPECT+.5;uv[i*2+1]=position.getY(i)+.5;}geometry.setAttribute('uv',new T.BufferAttribute(uv,2));return geometry;};
  const outlineTexture=(polygon:ArtPolygon)=>{const padU=14/1672,padV=14/941,minU=Math.max(0,Math.min(...polygon.map(p=>p[0]))-padU),maxU=Math.min(1,Math.max(...polygon.map(p=>p[0]))+padU),minV=Math.max(0,Math.min(...polygon.map(p=>p[1]))-padV),maxV=Math.min(1,Math.max(...polygon.map(p=>p[1]))+padV),width=maxU-minU,height=maxV-minV;const scale=Math.min(1,768/Math.max(width*1672,height*941));const image=document.createElement('canvas');image.width=Math.ceil(width*1672*scale);image.height=Math.ceil(height*941*scale);const ctx=image.getContext('2d');if(ctx){ctx.beginPath();polygon.forEach(([u,v],i)=>{const x=(u-minU)/width*image.width,y=(v-minV)/height*image.height;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});ctx.closePath();ctx.shadowColor='#f6cc72';ctx.shadowBlur=10*scale;ctx.strokeStyle='rgba(255,221,143,.75)';ctx.lineWidth=2*scale;ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle='rgba(255,242,196,.9)';ctx.lineWidth=Math.max(.8,scale);ctx.stroke();}const texture=new T.CanvasTexture(image);texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;return {texture,width,height,u:(minU+maxU)/2,v:(minV+maxV)/2};};
  const addHotspot=(layer:ArtLayer,polygon:ArtPolygon,identity:{category?:ModuleCategory;moduleId?:string;pin?:boolean},centroid:readonly[number,number])=>{
    const geometry=shapeGeometry(polygon);
    const material=new T.MeshBasicMaterial({map:layer.texture,transparent:true,opacity:0,depthWrite:false,color:'#ffffff',toneMapped:false});
    const mesh=new T.Mesh(geometry,material);mesh.position.z=.025+centroid[1]*.015;mesh.userData={...identity};mesh.renderOrder=3;layer.group.add(mesh);
    const outline=outlineTexture(polygon);const glowMaterial=new T.MeshBasicMaterial({map:outline.texture,transparent:true,opacity:0,depthWrite:false,toneMapped:false});
    const glow=new T.Mesh(new T.PlaneGeometry(outline.width*COZY_ART_ASPECT,outline.height),glowMaterial);glow.position.copy(point(outline.u,outline.v,.055));glow.userData.baseY=glow.position.y;glow.renderOrder=6;layer.group.add(glow);
    let halo:Three.Mesh|undefined;
    if(identity.category){const p=cozyBuildings[identity.category].ground;const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:{value:0},uOpacity:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;uniform float uTime,uOpacity;void main(){vec2 p=(vUv-.5)*2.;float r=length(p);float edge=exp(-pow((r-.75)*48.,2.));float aura=exp(-pow((r-.75)*13.,2.))*.22;float sweep=.75+.25*sin(atan(p.y,p.x)*3.-uTime*.7);gl_FragColor=vec4(1.,.79,.38,(edge+aura)*sweep*uOpacity);}'});halo=new T.Mesh(new T.PlaneGeometry(.24,.058),mat);halo.position.copy(point(p[0],p[1],.045));halo.renderOrder=5;layer.group.add(halo);}
    const hotspot:Hotspot={mesh,glow,halo,center:centroid,weight:0,target:0,...identity};layer.hotspots.push(hotspot);return hotspot;
  };
  const makeLayer=async(src:string,category:ModuleCategory|null)=>{const texture=await textureLoader.loadAsync(src);if(!alive){texture.dispose();throw new Error('Scene disposed');}texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());const group=new T.Group();scene.add(group);const material=createArtMaterial(T,texture,waterMask,category?cozyRoomArt[category].lights:cozyIslandLights,Boolean(category));const photo=new T.Mesh(new T.PlaneGeometry(COZY_ART_ASPECT,1),material);photo.renderOrder=1;group.add(photo);const layer:ArtLayer={group,material,atmosphere:createAtmosphere(T,group,Boolean(category)),hotspots:[],opacity:category?0:1,texture};layers.add(layer);
    if(category){for(const app of modules.filter(m=>m.category===category)){const art=cozyRoomArt[category].hotspots[app.id];if(art)addHotspot(layer,art.polygon,{moduleId:app.id,pin:!app.archived},cozyPin(art));}}
    else for(const key of Object.keys(cozyBuildings) as ModuleCategory[])addHotspot(layer,cozyBuildings[key].polygon,{category:key},cozyBuildings[key].center);
    return layer;
  };
  let island:ArtLayer;
  try{island=await makeLayer(cozyIslandArt,null);}catch(error){
    canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored);
    waterMask.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();throw error;
  }
  const viewBounds=()=>{const aspect=host.clientWidth/Math.max(host.clientHeight,1);const halfH=.505,halfW=halfH*aspect;return {halfH,halfW,min:Math.min(.5,halfW/COZY_ART_ASPECT),max:Math.max(.5,1-halfW/COZY_ART_ASPECT)};};
  const clampView=(u:number)=>{const b=viewBounds();return T.MathUtils.clamp(u,b.min,b.max);};
  const defaultView=()=>{
    if(!roomCategory)return host.clientWidth/Math.max(host.clientHeight,1)<1.45?.705:.5;
    const active=room?.hotspots.find(spot=>spot.moduleId===hoverId);
    if(active)return active.center[0];
    if(roomCategory==='life')return cozyPin(cozyRoomArt.life.hotspots['wandeng-evening'])[0];
    return roomCategory==='product'?.58:.5;
  };
  const nightTarget=()=>options.state().lamplit?1:0;
  let night=nightTarget();
  const render=()=>{if(drawable())renderer.render(scene,camera);};
  const refreshTargets=()=>{for(const spot of island.hotspots)spot.target=spot.category===selected?1:spot.category===hoverCategory?.58:0;for(const layer of layers)if(layer!==island)for(const spot of layer.hotspots)spot.target=spot.moduleId===hoverId?1:0;};
  const applyPose=()=>{
    const b=viewBounds(),ease=transition*transition*(3-2*transition);
    let zoom=1,centerU=viewU,centerV=.5;
    if(transition>0&&transition<1){const destination=selected?cozyBuildings[selected].center:[.69,.5];const forward=transition<.55?transition/.55:1;zoom=1+Math.sin(forward*Math.PI/2)*.17*(1-ease);centerU+=(destination[0]-centerU)*forward*.22*(1-ease);centerV+=(destination[1]-.5)*forward*.18*(1-ease);}
    camera.left=-b.halfW/zoom;camera.right=b.halfW/zoom;camera.top=b.halfH/zoom;camera.bottom=-b.halfH/zoom;camera.position.x=(centerU-.5)*COZY_ART_ASPECT+parallaxX*.003;camera.position.y=.5-centerV+parallaxY*.002;camera.updateProjectionMatrix();
    const scale=1/(camera.top-camera.bottom);
    const pinLimit=(camera.right-TAP_RADIUS/(Math.max(host.clientHeight,1)*scale))/COZY_ART_ASPECT;
    options.project?.(.5+camera.position.x/COZY_ART_ASPECT,.5-camera.position.y,scale,pinLimit);
    const roomFade=T.MathUtils.smoothstep(transition,.33,.92);island.opacity=1-roomFade;island.group.visible=island.opacity>.001;if(room){room.opacity=roomFade;room.group.visible=room.opacity>.001;}
    for(const layer of layers){if(layer!==island&&layer!==room){layer.group.visible=false;continue;}layer.material.uniforms.uNight.value=night;layer.material.uniforms.uOpacity.value=layer.opacity;layer.material.uniforms.uTime.value=time;layer.material.uniforms.uMotion.value=animationAllowed()?1:0;layer.atmosphere.update(time,layer.opacity,animationAllowed(),night);for(const spot of layer.hotspots){const active=spot.weight*layer.opacity;(spot.mesh.material as Three.MeshBasicMaterial).opacity=active*(.24-night*.19);(spot.mesh.material as Three.MeshBasicMaterial).color.setRGB(1+active*.10,1+active*.06,1);spot.mesh.position.y=animationAllowed()?spot.weight*.0015:0;(spot.glow.material as Three.MeshBasicMaterial).opacity=active*.78;spot.glow.position.y=spot.glow.userData.baseY+spot.mesh.position.y;if(spot.halo){const m=spot.halo.material as Three.ShaderMaterial;m.uniforms.uOpacity.value=active*.7;m.uniforms.uTime.value=time;}}}
  };
  const snap=()=>{night=nightTarget();transition=transitionTarget;viewU=clampView(targetViewU);parallaxX=0;parallaxY=0;for(const layer of layers)for(const spot of layer.hotspots)spot.weight=spot.target;applyPose();render();if(!loading)setBusy(false);};
  const tick=(now:number)=>{raf=0;if(!alive||!animationAllowed())return;const dt=lastTime?Math.min((now-lastTime)/1000,.05):0;lastTime=now;time+=dt;
    const target=nightTarget();
    night+=Math.sign(target-night)*Math.min(Math.abs(target-night),dt*1.6);
    transition+=(transitionTarget-transition)*(1-Math.exp(-dt*11));
    if(Math.abs(transition-transitionTarget)<.006){transition=transitionTarget;if(!loading)setBusy(false);}
    const amount=1-Math.exp(-dt*7);
    viewU+=(clampView(targetViewU)-viewU)*amount;parallaxX+=(targetParallaxX-parallaxX)*amount;parallaxY+=(targetParallaxY-parallaxY)*amount;for(const layer of layers)for(const spot of layer.hotspots)spot.weight+=(spot.target-spot.weight)*amount;
    if(now-lastDraw>=30){applyPose();render();lastDraw=now;}raf=requestAnimationFrame(tick);
  };
  const update=()=>{if(!alive)return;if(raf)cancelAnimationFrame(raf);raf=0;lastTime=0;if(animationAllowed())raf=requestAnimationFrame(tick);else snap();if(options.state().disabled){hoverCategory=null;hoverId=null;refreshTargets();options.hover(null);options.hoverModule(null);}};
  const wake=()=>{if(animationAllowed()){if(!raf)update();}else snap();};
  const setSelected=(category:ModuleCategory|null)=>{if(!alive)return;selected=category;refreshTargets();if(!roomCategory)targetViewU=clampView(category?cozyBuildings[category].center[0]:defaultView());wake();};
  const highlight=(category:ModuleCategory|null)=>{if(!alive)return;hoverCategory=category;refreshTargets();canvas.style.cursor=options.state().disabled?'default':category?'pointer':'grab';wake();};
  const highlightModule=(id:string|null)=>{if(!alive)return;hoverId=id;refreshTargets();if(id&&room){const spot=room.hotspots.find(h=>h.moduleId===id);if(spot){const b=viewBounds();if(b.max>b.min)targetViewU=clampView(spot.center[0]);}}canvas.style.cursor=options.state().disabled?'default':id?'pointer':'grab';wake();};
  const enter=(category:ModuleCategory|null,immediate=false)=>{const nonce=++transitionNonce;setBusy(true);loading=Boolean(category);hoverCategory=null;hoverId=null;options.hover(null);options.hoverModule(null);if(!category){roomCategory=null;transitionTarget=0;targetViewU=clampView(defaultView());refreshTargets();if(immediate)snap();else wake();return;}selected=category;refreshTargets();let promise=roomPromises.get(category);if(!promise){promise=makeLayer(cozyRoomArt[category].src,category);roomPromises.set(category,promise);}promise.then(layer=>{if(!alive||nonce!==transitionNonce)return;if(room&&room!==layer)room.group.visible=false;loading=false;room=layer;roomCategory=category;transitionTarget=1;targetViewU=clampView(defaultView());refreshTargets();if(immediate||!animationAllowed())snap();else wake();}).catch(()=>{if(alive&&nonce===transitionNonce){loading=false;setBusy(false);options.fail();}});};
  const rotate=(delta:number)=>{if(options.state().disabled)return;targetViewU=clampView(targetViewU+delta*.35);wake();};
  const coarse=window.matchMedia('(pointer: coarse)');
  const resize=()=>{if(!host.clientWidth||!host.clientHeight||contextLost)return;const compact=window.innerWidth<768||coarse.matches;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,compact?1.25:1.5));renderer.setSize(host.clientWidth,host.clientHeight);targetViewU=clampView(defaultView());viewU=targetViewU;applyPose();render();};
  const raycaster=new T.Raycaster(),pointer=new T.Vector2();
  const pick=(event:PointerEvent)=>{
    if(busy)return;
    const r=canvas.getBoundingClientRect();
    pointer.set((event.clientX-r.left)/r.width*2-1,-(event.clientY-r.top)/r.height*2+1);
    const layer=roomCategory&&room?room:island;
    // A porch light or tiny travel booklet needs a finger-sized target even near a polygon edge.
    const radius=TAP_RADIUS*(camera.top-camera.bottom)/r.height;
    const x=camera.position.x+pointer.x*camera.right,y=camera.position.y+pointer.y*camera.top;
    const pin=layer.hotspots.find(spot=>{
      if(!spot.category&&!spot.pin)return false;
      const [u,v]=spot.category?cozyBuildings[spot.category].ground:spot.center;
      return Math.hypot(x-(u-.5)*COZY_ART_ASPECT,y-(.5-v))<=radius;
    });
    if(pin)return pin;
    raycaster.setFromCamera(pointer,camera);
    const hit=raycaster.intersectObjects(layer.hotspots.map(h=>h.mesh),false)[0];
    return hit?layer.hotspots.find(h=>h.mesh===hit.object):undefined;
  };
  const clearHover=()=>{highlight(null);highlightModule(null);options.hover(null);options.hoverModule(null);};
  const down=(event:PointerEvent)=>{if(busy||dragging||options.state().disabled||event.button!==0)return;dragging={id:event.pointerId,x:event.clientX,y:event.clientY,view:viewU,moved:false};canvas.setPointerCapture(event.pointerId);};
  const move=(event:PointerEvent)=>{if(options.state().disabled||(dragging&&dragging.id!==event.pointerId))return;const r=canvas.getBoundingClientRect();targetParallaxX=(event.clientX-r.left)/r.width*2-1;targetParallaxY=-((event.clientY-r.top)/r.height*2-1);if(dragging){const dx=event.clientX-dragging.x;dragging.moved ||=Math.hypot(dx,event.clientY-dragging.y)>6;if(dragging.moved){targetViewU=clampView(dragging.view-dx/r.width*(viewBounds().halfW*2/COZY_ART_ASPECT));clearHover();wake();return;}}const hit=pick(event);if(hit?.category){if(hoverCategory!==hit.category){highlight(hit.category);options.hover(hit.category);}}else if(hit?.moduleId){if(hoverId!==hit.moduleId){hoverId=hit.moduleId;refreshTargets();options.hoverModule(modules.find(m=>m.id===hit.moduleId)||null);canvas.style.cursor='pointer';wake();}}else if(hoverCategory||hoverId)clearHover();};
  const up=(event:PointerEvent)=>{if(dragging?.id!==event.pointerId)return;const moved=dragging.moved;dragging=null;if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);if(moved||options.state().disabled)return;const hit=pick(event);if(hit?.category){setSelected(hit.category);if(options.preview)options.preview(hit.category);else options.select(hit.category);}else if(hit?.moduleId){const app=modules.find(m=>m.id===hit.moduleId);if(app)options.launch(app);}};
  const leave=()=>{targetParallaxX=0;targetParallaxY=0;if(!dragging)clearHover();};const cancel=()=>{dragging=null;leave();};
  sceneReady=true;
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('pointerleave',leave);
  const intersection=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{visible=entries.some(entry=>entry.isIntersecting);update();});
  intersection?.observe(host);
  coarse.addEventListener('change',resize);
  const observer=new ResizeObserver(resize);observer.observe(host);document.addEventListener('visibilitychange',update);reduced.addEventListener('change',update);resize();applyPose();update();
  return {get contextAvailable(){return !contextLost;},setSelected,highlight,highlightModule,enter,rotate,update,dispose:()=>{
    if(!alive)return;
    alive=false;transitionNonce++;setBusy(false);
    if(raf)cancelAnimationFrame(raf);
    observer.disconnect();intersection?.disconnect();coarse.removeEventListener('change',resize);
    document.removeEventListener('visibilitychange',update);reduced.removeEventListener('change',update);
    canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);
    canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('pointerleave',leave);
    canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored);
    const geometries=new Set<Three.BufferGeometry>(),materials=new Set<Three.Material>(),textures=new Set<Three.Texture>([waterMask]);
    scene.traverse(object=>{
      if(object instanceof T.Mesh||object instanceof T.Points||object instanceof T.LineSegments){
        geometries.add(object.geometry);
        for(const material of Array.isArray(object.material)?object.material:[object.material]){
          materials.add(material);
          if(material instanceof T.MeshBasicMaterial&&material.map)textures.add(material.map);
          if(material instanceof T.ShaderMaterial)for(const uniform of Object.values(material.uniforms))if(uniform.value instanceof T.Texture)textures.add(uniform.value);
        }
      }
    });
    for(const layer of layers)textures.add(layer.texture);
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
    renderer.dispose();renderer.forceContextLoss();canvas.remove();
  }};
}
