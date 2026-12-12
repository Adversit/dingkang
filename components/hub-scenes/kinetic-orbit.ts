import * as T from 'three';

// A pearl enamel torus lit by two broad studio strips and a cool rim.
function enamel() {
  return new T.ShaderMaterial({
    vertexShader:`
      varying vec3 N, P;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal;
        P=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 N, P;
      void main(){
        vec3 n=normalize(N), v=normalize(P), r=reflect(-v,n);
        float a=.5+.5*dot(n,normalize(vec3(-.55,.86,.4)));
        vec3 col=mix(vec3(.17,.24,.69),vec3(.86,.87,1.),smoothstep(.06,.93,a));
        float band=r.y+.23*r.x-.15*r.z;
        col=mix(col,vec3(.93,.91,1.),.5*smoothstep(-.02,.42,band));
        col+=vec3(.21,.2,.2)*exp(-pow(abs((band-.41)*9.),2.));
        col+=vec3(.21,.055,.055)*exp(-pow(abs((band+.27)*4.),2.));
        col+=vec3(.29,.49,.26)*exp(-pow(abs((band+.75)*8.),2.));
        col+=vec3(.30,.22,.13)*pow(1.-abs(dot(n,v)),2.);
        col+=vec3(.9)*pow(max(0.,dot(r,normalize(vec3(-.8,.5,.8)))),35.);
        col+=vec3(.8)*pow(max(0.,dot(r,normalize(vec3(.8,-.7,.3)))),60.);
        gl_FragColor=vec4(col,1.);
      }`,
  });
}

export function mountOrbit(host:HTMLDivElement) {
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!context)return;
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const camera=new T.PerspectiveCamera(32,1,.1,30);
  const scene=new T.Scene(),group=new T.Group();
  scene.add(group);
  const ring=new T.Mesh(new T.TorusGeometry(1.1,.239,48,152),enamel());
  group.add(ring);
  const light=new T.DirectionalLight(0xfffbff,3.4);
  light.position.set(-2,4,3);
  scene.add(light,new T.HemisphereLight(0xfafaff,0x8284fb,1.8));
  const satellites=[0x3e55dc,0xff8651,0x6683ef].map((color,i)=>{
    const radius=[1.78,1.59,1.48][i];
    const arm=new T.Group();
    arm.rotation.set([1.23,-1.36,.55][i],[.2,.1,.52][i],[-.32,.1,-.6][i],'ZXY');
    const line=new T.Mesh(new T.TorusGeometry(radius,.004,6,164),
      new T.MeshBasicMaterial({color:0x6973d7,transparent:true,opacity:.6}));
    const orb=new T.Mesh(new T.SphereGeometry([.117,.076,.054][i],28,20),
      new T.MeshStandardMaterial({color,roughness:.2,metalness:.17}));
    arm.add(line,orb);
    group.add(arm);
    return {orb,radius};
  });
  let frame=0,shown=false,lost=false,t=0,last=0,u=0,v=0,x=0,y=0;
  const paint=(now:number)=>{
    frame=0;
    const dt=last?Math.min((now-last)*.001,.05):0;
    last=now;t+=dt;
    const k=1-Math.exp(-5.8*dt);
    x+=(u-x)*k;y+=(v-y)*k;
    group.rotation.set(.15*y,.31*x,.05*Math.sin(t*.5));
    ring.rotation.set(.21*Math.sin(t*.7),.91+.17*Math.cos(t*.66),-.63+.12*Math.sin(t*.48),'ZXY');
    satellites.forEach(({orb,radius},i)=>{
      const a=t*[.59,-.47,.34][i]+[.42,3.37,4.92][i];
      orb.position.set(radius*Math.cos(a),radius*Math.sin(a),0);
    });
    renderer.render(scene,camera);
    host.dataset.orbit='live';
    frame=requestAnimationFrame(paint);
  };
  function sync(){
    cancelAnimationFrame(frame);
    last=0;
    if(!lost&&shown&&!document.hidden)frame=requestAnimationFrame(paint);
  }
  const observer=new IntersectionObserver(entries=>{shown=entries[0].isIntersecting;sync();});
  const size=new ResizeObserver(()=>{
    const {clientWidth:w,clientHeight:h}=host;
    if(!w||!h)return;
    camera.aspect=w/h;
    camera.position.z=Math.max(5.35,7.02/camera.aspect);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75));
    renderer.setSize(w,h,false);
  });
  const move=(event:PointerEvent)=>{
    const box=host.getBoundingClientRect();
    u=(event.clientX-box.left)/box.width*2-1;
    v=(event.clientY-box.top)/box.height*2-1;
  };
  const reset=()=>{u=0;v=0;};
  const fallback=()=>{lost=true;host.dataset.orbit='still';sync();};
  const restore=()=>{lost=false;sync();};
  canvas.addEventListener('webglcontextlost',fallback);
  canvas.addEventListener('webglcontextrestored',restore);
  host.addEventListener('pointermove',move);
  host.addEventListener('pointerleave',reset);
  document.addEventListener('visibilitychange',sync);
  observer.observe(host);size.observe(host);
  host.appendChild(canvas);
  return ()=>{
    cancelAnimationFrame(frame);observer.disconnect();size.disconnect();
    document.removeEventListener('visibilitychange',sync);
    host.removeEventListener('pointermove',move);host.removeEventListener('pointerleave',reset);
    canvas.removeEventListener('webglcontextlost',fallback);
    canvas.removeEventListener('webglcontextrestored',restore);
    group.traverse(child=>{if(child instanceof T.Mesh){child.geometry.dispose();child.material.dispose();}});
    renderer.dispose();
    canvas.remove();
    delete host.dataset.orbit;
  };
}
