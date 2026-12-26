import * as T from 'three';
import {readImage} from './image';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {caption, dial, ease, studio, tau} from './showcase-art';
import type {Clip, Painter} from './project';

// Reflect three long softboxes and a green studio wall in the curved metal.
// All vectors are in view space, so turning the exhibit changes its highlights.
function alloy(color:string,polish:number,stand=false){
  return new T.ShaderMaterial({
    uniforms:{base:{value:new T.Color(color)},polish:{value:polish},sweep:{value:0}},
    vertexShader:`
      varying vec3 normalV,eyeV,local;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        normalV=normalMatrix*normal;
        eyeV=-view.xyz;
        local=position;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      uniform vec3 base;
      uniform float polish,sweep;
      varying vec3 normalV,eyeV,local;
      float soft(float x,float w,float blur) {
        return 1.-smoothstep(w,w+blur,abs(x));
      }
      void main(){
        vec3 n=normalize(normalV),v=normalize(eyeV);
        vec3 r=reflect(-v,n);
        float edge=pow(1.-clamp(dot(v,n),0.,1.),3.);
        float warm=soft(r.x+r.y*.41+.57,.045,.22);
        float cool=soft(r.x-r.y*.19-.72,.055,.12);
        float rim=soft(r.y-.79,.045,.14);
        float key=soft(r.x-r.y*.34+sweep,.018,.11);
        float diff=.22+.46*max(0.,dot(n,normalize(vec3(-.4,.78,.58))));
        float grooves=.98+.02*sin(820.*local.y+17.*local.x);
        float metal=.11+.19*r.y+1.47*warm+.81*cool+1.74*rim+1.65*key;
        vec3 c=base*grooves*(diff+polish*metal);
        c+=polish*(vec3(.28,.18,.10)*warm+vec3(.19,.34,.41)*cool);
        c+=edge*vec3(.28,.22,.13)*polish;
        ${stand?`
        // Radially brushed lid. The hovering exhibit casts a long, soft shadow.
        vec2 p=local.xz;
        float radius=length(p);
        float light=pow(abs(dot(normalize(p+vec2(.0001)),normalize(vec2(.65+sweep*.14,.85)))),9.);
        float engrave=.025*sin(radius*1100.);
        float occlusion=1.-exp(-dot(p*p,vec2(4.,26.)));
        float rimLine=soft(radius-.76,.006,.004)+soft(radius-.791,.001,.006)+soft(radius-1.07,.003,.004);
        vec3 brushed=base*(.6+engrave+.82*light);
        brushed+=vec3(.09,.096,.078)*(light*.64+.16+.12*radius);
        brushed+=vec3(.68,.34,.08)*rimLine*(.22+.64*light);
        brushed+=vec3(.25,.12,.036)*exp(-dot(p*p,vec2(7.,6.5)));
        c=mix(c,brushed*(.09+.91*occlusion),smoothstep(.58,.75,n.y));`:''}
        c=c/(1.+.33*c);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}

function sculpture(image:HTMLCanvasElement,custom:boolean){
  const scene=new T.Scene();
  const brass=alloy('#d9953e',.95),pale=alloy('#ffe5ab',1),jade=alloy('#12504d',.4);
  const base=alloy('#0c2929',.31),accent=alloy('#ffbb65',.85),vermilion=alloy('#d43d1a',.55);
  const top=alloy('#123a38',.54,true);
  const finishes=[brass,pale,jade,base,accent,vermilion,top];
  const group=(parent:T.Object3D)=>{
    const g=new T.Group();parent.add(g);return g;
  };
  const hero=group(scene),body=group(hero);
  const needle=group(body);
  const left=group(hero),right=group(hero);
  const deck=group(scene);
  const texture=new T.Texture(image);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;texture.needsUpdate=true;
  const print=new T.MeshBasicMaterial({map:texture,transparent:custom});
  const mesh=(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0)=>{
    const item=new T.Mesh(g,m);
    item.position.set(x,y,z);parent.add(item);return item;
  };
  function coin(parent:T.Object3D,r:number,depth:number,z:number,m:T.Material){
    const item=mesh(parent,new T.CylinderGeometry(r,r,depth,112),m,0,0,z);
    item.rotation.x=Math.PI/2;
  }
  function ring(parent:T.Object3D,r:number,tube:number,z:number,m:T.Material,arc=tau){
    return mesh(parent,new T.TorusGeometry(r,tube,10,128,arc),m,0,0,z);
  }
  function teeth(parent:T.Object3D,r:number,z:number,n:number,l:number,w:number,m:T.Material){
    const g=new T.BoxGeometry(w,l,.014);
    const bars=new T.InstancedMesh(g,m,n);
    const pose=new T.Object3D();
    for(let i=0;i<n;i++){
      const a=tau*i/n;
      pose.position.set(-r*Math.sin(a),r*Math.cos(a),z);
      pose.rotation.z=a;pose.updateMatrix();bars.setMatrixAt(i,pose.matrix);
    }
    bars.instanceMatrix.needsUpdate=true;parent.add(bars);
  }

  // Stepped metal plinth. Its top face is visible from above the horizon.
  for(const [r,y,h,m] of [
    [1.28,-1.265,.09,base],[1.274,-1.212,.018,brass],[1.185,-1.166,.075,jade],
    [1.17,-1.12,.018,pale],[1.133,-1.099,.024,top],
  ] as const)mesh(deck,new T.CylinderGeometry(r,r,h,96),m,0,y);
  const foot=mesh(deck,new T.TorusGeometry(1.23,.012,8,112),pale,0,-1.237);
  foot.rotation.x=Math.PI/2;
  const halo=group(scene);
  ring(halo,1.269,.008,-.61,brass);
  ring(halo,1.314,.0035,-.61,pale);
  teeth(halo,1.274,-.606,60,.041,.005,new T.MeshBasicMaterial({color:'#deb472'}));
  for(const side of [left,right]){
    for(const [r,s,z,m] of [[1.063,.028,-.05,brass],[1.103,.006,-.04,pale],[1.118,.007,-.04,accent]] as const){
      ring(side,r,s,z,m,Math.PI-.06).rotation.z=side===left?Math.PI/2+.03:-Math.PI/2+.03;
    }
    for(const top of [1,-1])mesh(side,new T.OctahedronGeometry(.046),pale,side===left?-.035:.035,1.061*top,-.05);
  }
  let crystal:T.ShaderMaterial|undefined;
  if(custom){
    const aspect=image.width/image.height;
    const h=Math.min(1.88,2.21/aspect),w=h*aspect;
    const plate=(dx:number,dz:number,z:number,m:T.Material)=>
      mesh(body,new RoundedBoxGeometry(w+dx,h+dx,dz,4,Math.min(dx*.35,dz*.42)),m,0,0,z);
    plate(.135,.13,0,brass);
    plate(.115,.107,.037,base);
    plate(.061,.042,.092,pale);
    plate(.049,.036,.099,jade);
    mesh(body,new T.PlaneGeometry(w,h),print,0,0,.12);
  }else{
    coin(body,.976,.23,-.01,brass);
    coin(body,.982,.075,-.023,jade);
    coin(body,.958,.122,.077,base);
    ring(body,.979,.014,-.08,pale);
    ring(body,.973,.019,.046,pale);
    ring(body,.943,.034,.126,brass);
    ring(body,.911,.01,.14,pale);
    mesh(body,new T.CircleGeometry(.903,128),print,0,0,.14);
    ring(body,.884,.006,.15,accent);
    teeth(body,.942,.159,96,.042,.007,new T.MeshBasicMaterial({color:'#efd294'}));
    for(let i=0;i<12;i++){
      const a=tau*i/12;
      const pin=mesh(body,new T.OctahedronGeometry(.023),pale,.839*Math.sin(a),.839*Math.cos(a),.151);
      pin.rotation.z=-a;
    }
    coin(body,.149,.032,.159,brass);
    ring(body,.128,.015,.176,pale);
    const arrow=(sign:number,length:number,side:number,mat:T.Material)=>{
      const s=new T.Shape();
      s.moveTo(0,0);s.lineTo(.066*side,.095*sign);s.lineTo(0,length*sign);s.closePath();
      mesh(needle,new T.ExtrudeGeometry(s,{depth:.009,bevelSegments:2,bevelSize:.005,bevelThickness:.005}),mat,0,0,.196);
    };
    arrow(1,.799,1,vermilion);arrow(1,.799,-1,brass);
    arrow(-1,.553,-1,jade);arrow(-1,.553,1,pale);
    coin(needle,.077,.05,.21,pale);
    mesh(needle,new T.SphereGeometry(.052,24,16),vermilion,0,0,.23);
    crystal=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{glint:{value:0}},
      vertexShader:`
        varying vec2 face;
        varying vec3 eyeV,normalV;
        void main(){
          vec4 view=modelViewMatrix*vec4(position,1.);
          face=position.xy/.895;
          normalV=normalMatrix*vec3(face*.22,1.);
          eyeV=-view.xyz;
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader:`
        varying vec2 face;
        varying vec3 eyeV,normalV;
        uniform float glint;
        void main(){
          vec3 n=normalize(normalV),v=normalize(eyeV);
          vec3 r=reflect(-v,n);
          float edge=pow(1.-clamp(dot(v,n),0.,1.),2.);
          float grazing=smoothstep(.77,1.,length(face));
          float streak=r.x+.54*r.y-glint;
          float reflection=.22*exp(-38.*streak*streak)+.14*exp(-370.*(streak+.21)*(streak+.21));
          float rim=pow(max(0.,dot(face,vec2(-.6,.8))),5.);
          float shade=clamp(.014+edge*.20+reflection+.21*rim+.17*grazing,0.,.7);
          gl_FragColor=vec4(mix(vec3(.64,.95,1.),vec3(1.,.85,.54),rim),shade);
          #include <colorspace_fragment>
        }`,
    });
    mesh(body,new T.CircleGeometry(.895,128),crystal,0,0,.287);
  }

  function set(t:number,clip:Clip){
    const spin=ease(.18,5,t),open=ease(.2,2,t)*(1-ease(3.65,5,t));
    const stop=ease(4.92,5.8,t);
    const travel=(1-spin)*1.18;
    hero.rotation.set(-.12*travel,-travel+.11*Math.sin(t*1.34)*(1-stop),.08*travel);
    hero.position.y=-.204*(1-ease(.32,3.2,t))+.045*Math.sin(t*2.2)*(1-stop);
    body.rotation.z=custom?-.055*travel:travel*.87;
    needle.rotation.z=2.3*(1-ease(1.15,4.97,t))+.19*Math.sin(t*5.54)*(1-stop)-.31;
    halo.rotation.z=ease(0,6,t)*.91;
    deck.rotation.y=.75*spin;
    for(const [side,sign] of [[left,-1],[right,1]] as const){
      side.position.x=sign*.335*open;
      side.rotation.y=sign*.82*open;
      side.rotation.z=sign*.18*open;
    }
    const sweep=1.45-2.9*ease(0,2.44,t)+2.9*ease(3.96,5.92,t);
    for(const finish of finishes)finish.uniforms.sweep.value=sweep;
    if(crystal)crystal.uniforms.glint.value=.57-sweep*.94;
    accent.uniforms.base.value.set(clip.accent);
  }

  return {scene,set,dispose(){
    scene.traverse(node=>{
      if(node instanceof T.Mesh)node.geometry.dispose();
      if(node instanceof T.InstancedMesh)node.dispose();
    });
    for(const finish of finishes)finish.dispose();
    crystal?.dispose();print.dispose();texture.dispose();
    scene.traverse(node=>{
      if(node instanceof T.Mesh&&node.material!==print&&node.material instanceof T.MeshBasicMaterial)node.material.dispose();
    });
  }};
}

function flat(image:HTMLCanvasElement,custom:boolean):Painter{
  return (c,t,clip)=>{
    const {x,y,radius}=studio(c,t,clip);
    const step=ease(.1,5,t);
    const size=radius*(1+(custom?.19:.55)*(1-step));
    c.save();
    c.translate(x,y);c.rotate((1-step)*.19);
    c.scale(size,size);
    const brass=c.createLinearGradient(-1,-.55,.86,.13);
    brass.addColorStop(0,'#ae612e');brass.addColorStop(.42,'#fff5d1');
    brass.addColorStop(.53,'#d48337');brass.addColorStop(.96,'#ffe4a8');
    c.strokeStyle=brass;
    const circle=(r:number,l:number)=>{
      c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=l;c.stroke();
    };
    circle(1.16,.01);circle(1.11,.026);
    if(custom){
      c.imageSmoothingQuality='high';
      const scale=Math.min(2.2/image.width,1.88/image.height);
      const w=image.width*scale,h=image.height*scale;
      c.fillStyle='#0b3235';c.lineWidth=.04;
      c.beginPath();c.rect(-w*.5-.05,-h*.5-.05,w+.1,h+.1);c.fill();c.stroke();
      c.drawImage(image,-w*.5,-h*.5,w,h);
    }else{
      c.save();c.beginPath();c.arc(0,0,.96,0,tau);c.clip();
      c.drawImage(image,-.96,-.96,1.92,1.92);c.restore();
      circle(.97,.05);circle(1.01,.012);
      c.rotate(.31-(1-step)*2.3);
      c.beginPath();c.moveTo(0,-.81);c.lineTo(.066,0);c.lineTo(0,.57);c.lineTo(-.066,0);
      c.closePath();c.fillStyle=brass;c.fill();
      c.beginPath();c.arc(0,0,.07,0,tau);c.fillStyle='#ba351f';c.fill();c.lineWidth=.02;c.stroke();
    }
    c.restore();
    caption(c,t,clip);
  };
}

async function decode(src:string){
  const image=await readImage(src);
  // Keep one native-size raster. Scaling an encoded image directly lets the
  // browser change its decode resolution between the first draw and a seek.
  const art=document.createElement('canvas');
  art.width=image.naturalWidth;art.height=image.naturalHeight;
  art.getContext('2d')!.drawImage(image,0,0);
  return art;
}

export async function createShowcase(src:string|undefined,onLost:()=>void){
  const image=src?await decode(src):dial();
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:true});
  if(!gl)return {paint:flat(image,!!src),mode:'flat' as const};
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  const model=sculpture(image,!!src);
  const camera=new T.PerspectiveCamera(27,1,.1,45);
  canvas.addEventListener('webglcontextlost',onLost);
  const paint:Painter=(c,t,clip)=>{
    const {width:w,height:h}=c.canvas;
    const {x,y,radius}=studio(c,t,clip);
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);
    const zoom=1+(src?.29:.95)*(1-ease(.1,3.8,t));
    const distance=h/(2*Math.tan(Math.PI*camera.fov/360)*radius*zoom);
    const tilt=.145+.1*(1-ease(0,5,t));
    camera.position.set(0,Math.sin(tilt)*distance,Math.cos(tilt)*distance);
    camera.lookAt(0,0,0);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    // Off-axis projection keeps the final product square to the lens beside the title.
    camera.projectionMatrix.elements[8]=1-2*x/w;
    camera.projectionMatrix.elements[9]=2*y/h-1;
    model.set(t,clip);
    renderer.render(model.scene,camera);
    c.drawImage(canvas,0,0);
    caption(c,t,clip);
  };
  return {paint,mode:'three' as const,dispose(){
    canvas.removeEventListener('webglcontextlost',onLost);
    model.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }};
}
