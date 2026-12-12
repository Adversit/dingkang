import * as T from 'three';
import {OrbitSpin} from './kinetic-spin';

// Two strip lights, a moving pearl highlight and a reflection from the highlighted satellite.
function enamel() {
  return new T.ShaderMaterial({
    uniforms:{
      sweep:{value:new T.Vector3()},
      source:{value:new T.Vector3()},
      tint:{value:new T.Color()},
      power:{value:0},
    },
    vertexShader:`
      varying vec3 N, P;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal;
        P=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform vec3 sweep, source, tint;
      uniform float power;
      varying vec3 N, P;
      float strip(float d){return exp(-d*d);}
      void main(){
        vec3 n=normalize(N), v=normalize(P), r=reflect(-v,n);
        float a=.5+.5*dot(n,normalize(vec3(-.55,.86,.4)));
        vec3 col=mix(vec3(.15,.21,.59),vec3(.81,.84,.99),smoothstep(.06,.93,a));
        float band=dot(r,sweep);
        col=mix(col,vec3(.95,.94,1.),.52*smoothstep(-.02,.42,band));
        col+=vec3(.21,.20,.2)*strip((band-.41)*9.);
        col+=vec3(.21,.08,.08)*strip((band+.27)*4.);
        col+=vec3(.25,.45,.26)*strip((band+.75)*8.);
        col+=vec3(.30,.22,.13)*pow(max(0.,1.-abs(dot(n,v))),2.);
        col+=vec3(.68)*pow(max(0.,dot(r,normalize(vec3(-.8,.5,.8)))),35.);
        col+=vec3(.72)*pow(max(0.,dot(r,normalize(vec3(.8,-.7,.3)))),60.);
        vec3 delta=source+P;
        float bounce=power/(.32+dot(delta,delta));
        col+=bounce*(tint+.16)*(.25+.75*max(0.,dot(n,normalize(delta))));
        gl_FragColor=vec4(col,1.);
      }`,
  });
}

// The bright wake wraps continuously through the seam of each orbit.
function trajectory(color:number,direction:number) {
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{
      tone:{value:new T.Color(color)},phase:{value:0},
      direction:{value:direction},focus:{value:0},
    },
    vertexShader:`
      uniform float focus;
      varying float angle;
      void main(){
        angle=uv.x*6.2831853;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*(focus*.003),1.);
      }`,
    fragmentShader:`
      varying float angle;
      uniform float phase,direction,focus;
      uniform vec3 tone;
      void main(){
        float tail=exp(-3.5*mod((phase-angle)*direction,6.2831853));
        vec3 ink=mix(vec3(.15,.20,.53),tone,min(1.,.36+focus+tail));
        gl_FragColor=vec4(ink,.37+.34*focus+.55*tail);
        #include <colorspace_fragment>
      }`,
  });
}

const paths=[
  {color:0x4056df,radius:1.74,size:.113,tilt:1.23,yaw:.2,roll:-.32,speed:.59,start:.42},
  {color:0x1aaea4,radius:1.43,size:.074,tilt:.64,yaw:.52,roll:-.6,speed:.34,start:4.15},
  {color:0xff8146,radius:1.59,size:.086,tilt:-1.36,yaw:.1,roll:.1,speed:-.47,start:3.37},
];

export function mountOrbit(host:HTMLDivElement,highlight:{current:number}) {
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!context)return;
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const camera=new T.PerspectiveCamera(32,1,.1,30);
  const scene=new T.Scene(),group=new T.Group();
  scene.add(group);
  const ring=new T.Mesh(new T.TorusGeometry(1.1,.239,40,144),enamel());
  group.add(ring);
  const light=new T.DirectionalLight(0xfffbff,3.4);
  light.position.set(-2,4,3);
  scene.add(light,new T.HemisphereLight(0xfafaff,0x8284fb,1.8));
  const satellites=paths.map(({color,radius,size,tilt,yaw,roll,speed,start})=>{
    const arm=new T.Group();
    arm.rotation.set(tilt,yaw,roll,'ZXY');
    const line=new T.Mesh(new T.TorusGeometry(radius,.005,6,144),trajectory(color,Math.sign(speed)));
    const orb=new T.Mesh(new T.SphereGeometry(size,24,16),
      new T.MeshStandardMaterial({color,roughness:.2,metalness:.17}));
    arm.add(line,orb);
    group.add(arm);
    return {orb,line,radius,speed,start};
  });
  const shadow=new T.Mesh(new T.PlaneGeometry(2.8,.42),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 ground;
      void main(){
        ground=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 ground;
      void main(){
        gl_FragColor=vec4(.28,.36,.70,.25*exp(-19.*dot(ground,ground)));
      }`,
  }));
  scene.add(shadow);
  const spin=new OrbitSpin();
  const listeners=new AbortController();
  const enamelLight=ring.material.uniforms;
  let frame=0,shown=false,lost=false,width=0,compact=false;
  let t=0,last=0,u=0,v=0,x=0,y=0,energy=0;
  const paint=(now:number)=>{
    frame=requestAnimationFrame(paint);
    const active=spin.pointer!==null||Math.abs(spin.speed)>.15||highlight.current!==-1;
    if(last&&now-last<(compact&&!active?32:15))return;
    const dt=last?Math.min((now-last)*.001,.064):0;
    last=now;t+=dt;
    spin.advance(dt);
    const k=1-Math.exp(-8*dt);
    x+=(u-x)*k;y+=(v-y)*k;
    energy+=((spin.pointer!==null?1:Math.abs(spin.speed)/6)-energy)*k;
    group.rotation.set(.13*y,.21*x,.05*Math.sin(t*.5));
    group.position.y=.035*Math.sin(t*.85)+.055*energy;
    const roll=-.63+.12*Math.sin(t*.48)-spin.angle;
    ring.rotation.set(.18*Math.sin(t*.7),.85+.14*Math.cos(t*.66),roll,'ZXY');
    enamelLight.sweep.value.set(.23+.27*x+.22*Math.sin(roll),1,-.15+.22*y+.28*energy);
    light.position.set(-2+2*x,4-2*y,3);
    satellites.forEach(({orb,line,radius,speed,start},i)=>{
      const a=start+t*speed+spin.angle*Math.sign(speed);
      const {phase,focus}=line.material.uniforms;
      phase.value=a;
      focus.value+=((highlight.current===i?1:0)-focus.value)*k;
      orb.position.set(radius*Math.cos(a),radius*Math.sin(a),0);
      orb.scale.setScalar(1+.47*focus.value);
    });
    const source=satellites[highlight.current]??satellites[0];
    source.orb.getWorldPosition(enamelLight.source.value).sub(camera.position);
    enamelLight.tint.value.copy(source.orb.material.color);
    enamelLight.power.value=.08+.32*source.line.material.uniforms.focus.value+.1*energy;
    shadow.position.set(-x*.13,-1.34,-.12);
    shadow.scale.x=.83+.19*Math.abs(Math.sin(roll))+.12*energy;
    shadow.scale.y=1+group.position.y*2;
    renderer.render(scene,camera);
    if(host.dataset.orbit!=='live')host.dataset.orbit='live';
  };
  function cancel(){
    if(spin.pointer!==null&&host.hasPointerCapture(spin.pointer))host.releasePointerCapture(spin.pointer);
    spin.cancel();
    u=v=0;
  }
  function sync(){
    cancelAnimationFrame(frame);
    last=0;
    if(!listeners.signal.aborted&&!lost&&shown&&width&&!document.hidden)frame=requestAnimationFrame(paint);
    else cancel();
  }
  const observer=new IntersectionObserver(entries=>{shown=entries[entries.length-1].isIntersecting;sync();});
  const size=new ResizeObserver(()=>{
    if(listeners.signal.aborted)return;
    const {clientWidth:w,clientHeight:h}=host;
    width=h?w:0;
    if(!width){sync();return;}
    compact=w<500;
    camera.aspect=w/h;
    camera.position.z=Math.max(5.52,Math.hypot(1.92,6.75/camera.aspect));
    camera.updateProjectionMatrix();
    renderer.setDrawingBufferSize(w,h,Math.min(window.devicePixelRatio,compact?1.35:1.5));
    sync();
  });
  const down=(event:PointerEvent)=>{
    if(!event.isPrimary||event.button!==0||spin.pointer!==null||lost)return;
    host.setPointerCapture(event.pointerId);
    spin.start(event.pointerId,event.clientX,event.timeStamp);
  };
  const move=(event:PointerEvent)=>{
    if(!event.isPrimary||!width||lost)return;
    spin.move(event.pointerId,event.clientX,event.timeStamp,width);
    const box=host.getBoundingClientRect();
    u=T.MathUtils.clamp((event.clientX-box.left)/width*2-1,-1,1);
    v=T.MathUtils.clamp((event.clientY-box.top)/box.height*2-1,-1,1);
  };
  const up=(event:PointerEvent)=>{
    spin.end(event.pointerId,event.timeStamp);
    if(event.pointerType!=='mouse')u=v=0;
  };
  const interrupted=(event:PointerEvent)=>{if(event.pointerId===spin.pointer)cancel();};
  const leave=()=>{if(spin.pointer===null)u=v=0;};
  const fallback=()=>{lost=true;host.dataset.orbit='still';sync();};
  const restore=()=>{lost=false;sync();};
  const options={signal:listeners.signal};
  canvas.addEventListener('webglcontextlost',fallback,options);
  canvas.addEventListener('webglcontextrestored',restore,options);
  host.addEventListener('pointerdown',down,options);
  host.addEventListener('pointermove',move,options);
  host.addEventListener('pointerup',up,options);
  host.addEventListener('pointercancel',interrupted,options);
  host.addEventListener('lostpointercapture',interrupted,options);
  host.addEventListener('pointerleave',leave,options);
  window.addEventListener('blur',cancel,options);
  document.addEventListener('visibilitychange',sync,options);
  observer.observe(host);size.observe(host);
  host.appendChild(canvas);
  return ()=>{
    listeners.abort();
    cancel();
    cancelAnimationFrame(frame);observer.disconnect();size.disconnect();
    scene.traverse(child=>{if(child instanceof T.Mesh){child.geometry.dispose();child.material.dispose();}});
    renderer.dispose();
    if(!lost)renderer.forceContextLoss();
    canvas.remove();
    delete host.dataset.orbit;
  };
}
