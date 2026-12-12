import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU=Math.PI*2;
const {sin,cos,PI}=Math;

/** Every moving object is sampled from the same clock, including after scrubbing. */
export function buildTideScene(mount:HTMLElement){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power', preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(38,1,.1,170);
  const sun=new T.DirectionalLight(0xffedcb,2.6), fill=new T.HemisphereLight(0xfff6ef,0x91bcce,1.7);
  scene.add(sun,fill);
  const uniforms={
    top:{value:new T.Color()}, bottom:{value:new T.Color()},deep:{value:new T.Color()},shallow:{value:new T.Color()},
    glow:{value:new T.Color()},orb:{value:new T.Vector3()},night:{value:0},phase:{value:0},
  };
  const vertexShader=`varying vec3 pos; void main(){
    pos=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  }`;
  const fragmentHeader=`varying vec3 pos;
   uniform float night,phase; uniform vec3 top,bottom,deep,shallow,glow,orb;
   float hash(vec2 p){return fract(sin(dot(p,vec2(12.71,37.71)))*43758.5453);}`;
  const sky=new T.Mesh(new T.SphereGeometry(108,40,24),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,vertexShader,
    fragmentShader:fragmentHeader+`
    void main(){
      vec3 d=normalize(pos-cameraPosition);
      float h=clamp(d.y*2.1,0.,1.);
      vec3 col=mix(bottom,top,pow(h,.6));
      float dist=length(d-orb);
      col+=glow*(.38*exp(-6.*dist)+.43*exp(-19.*dist)+1.-smoothstep(.042,.043,dist));
      vec2 skyUv=d.xy/(.35+abs(d.z))*145.;
      float star=hash(floor(skyUv));
      col+=step(.98,star)*(1.-smoothstep(.01,.23,length(fract(skyUv)-.5)))*night*(.6+.4*cos(phase*6.+star*3000.));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
  }));
  scene.add(sky);
  const water=new T.Mesh(new T.PlaneGeometry(150,150),new T.ShaderMaterial({
    uniforms,vertexShader,
    fragmentShader:fragmentHeader+`
    void main(){
      vec2 p=pos.xz;
      vec3 d=normalize(pos-cameraPosition);
      float wave=sin(p.x*2.3+phase*6.+1.5*sin(p.y*4.-phase*3.))*.2+sin(p.y*5.2+phase*4.)*.3;
      float r=length((p-vec2(.25,-.3))*vec2(.88,1.19))+wave*.1;
      float foam=1.-smoothstep(.025,.055,abs(sin(r*6.5-phase*5.+wave)));
      float shore=(1.-smoothstep(2.4,4.6,r));
      vec3 col=mix(deep,shallow,clamp(shore*.9+wave*.12+.1,0.,1.));
      float row=floor(p.y*8.+wave*2.);
      float rip=hash(vec2(floor(p.x*2.+wave*3.+hash(vec2(row)) * 17.),row));
      float line=1.-smoothstep(.02,.22,abs(fract(p.y*8.+wave*2.)-.5));
      float spec=exp(-abs(normalize(d.xz).x-orb.x+wave*.13)*13.);
      col+=glow*spec*(.07+line*rip*.85)+(.08+.35*(1.-night))*vec3(.54,.91,.99)*(step(.80,rip)*line+foam*shore);
      col=mix(col,bottom,smoothstep(9.,58.,length(p))*.86);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
  }));
  water.rotation.x=-PI/2;scene.add(water);
  let seed=72815;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const pieces:T.BufferGeometry[]=[];
  function add(geometry:T.BufferGeometry,color:number,x:number,y:number,z:number,rx=0,ry=0,rz=0){
    const geo=geometry.index?geometry.toNonIndexed():geometry;
    if(geo!==geometry)geometry.dispose();
    geo.deleteAttribute('uv');
    geo.rotateX(rx);geo.rotateZ(rz);geo.rotateY(ry);geo.translate(x,y,z);
    geo.computeVertexNormals();
    const tint=new T.Color(color),colors=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)tint.toArray(colors,i);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
    pieces.push(geo);
  }
  function collect(){
    const mesh=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.87}));
    for(const item of pieces)item.dispose();
    pieces.length=0;scene.add(mesh);return mesh;
  }
  function cyl(top:number,base:number,height:number,color:number,x:number,y:number,z:number,n=16){
    add(new T.CylinderGeometry(top,base,height,n),color,x,y,z);
  }
  function box(w:number,h:number,d:number,color:number,x:number,y:number,z:number,roll=0,turn=0){
    add(new T.BoxGeometry(w,h,d),color,x,y,z,0,turn,roll);
  }
  const rock=[0x435872,0x596779,0x637688,0x859199,0x53636e];
  for(let k=0;k<2;k++){
    const count=168,radius=32+k*10,verts:number[]=[];
    const peaks=Array.from({length:count},(_,i)=>{
      const a=i*TAU/count;
      const h=.25+1.14*sin(a*7+k*3)+.78*sin(a*15+k)+rand()*1.35+k*1.48;
      return [radius*cos(a),h,radius*sin(a)];
    });
    for(let i=0;i<count;i++){
      const p=peaks[i],q=peaks[(i+1)%count],f=.83+.06*cos(i*TAU/count*11),g=.83+.06*cos((i+1)*TAU/count*11);
      const foot=[p[0]*f,-.6,p[2]*f],next=[q[0]*g,-.6,q[2]*g];
      verts.push(...p,...q,...foot,...q,...next,...foot);
    }
    const ridge=new T.BufferGeometry();
    ridge.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    const ridgeMesh=new T.Mesh(ridge,new T.MeshStandardMaterial({color:0x3c7592,flatShading:true,side:T.DoubleSide}));
    scene.add(ridgeMesh);
  }
  add(new T.CylinderGeometry(2.65,3.3,1,18).scale(1,.96,.7),0x5d6a71,.25,.08,-.3);
  add(new T.CylinderGeometry(2.5,2.73,.18,18).scale(1,1,.7),0x769957,.25,.62,-.3);
  for(let i=0;i<60;i++){
    const a=i/60*TAU,r=2.66+rand()*.65;
    const size=.16+rand()*.47;
    if(sin(a)>.8 && Math.abs(.46+r*cos(a))<.65) continue;
    add(new T.DodecahedronGeometry(size).scale(1,1.2,1),rock[i%rock.length],.25+r*cos(a),.08+rand()*.17,-.3+r*.72*sin(a),rand(),a);
  }
  for(let i=0;i<36;i++){
    const x=-2+rand()*4.55,z=-1.7+rand()*1.87;
    if((x-.25)**2/5+(z+.3)**2/2.4>1 || (x>-.34&&x<1.2&&z>-.91) || (x<-.3&&z>-.55))continue;
    const h=.37+rand()*.72;
    cyl(.046,.052,h*.7,0x703f2a,x,.71+h*.29,z,6);
    for(let k=0;k<3;k++)cyl(.001,h*(.31-k*.045),h*.60,[0x195146,0x257260,0x429166][k],x,.71+h*(.48+.19*k),z,7);
  }
  for(let i=0;i<115;i++){
    const x=-2.25+rand()*5,z=-1.8+rand()*3.1;
    if((x-.25)**2/5.6+(z+.3)**2/2.7>.97)continue;
    add(new T.DodecahedronGeometry(.035+rand()*.067),[0x608b40,0x85ad4b,0xeec261,0xbdd16b][i%4],x,.73,z);
  }
  const red=0xc44330,white=0xfff2d3,iron=0x163340,wood=0x926046;
  const tx=.58,tz=-.34;
  cyl(.78,.84,.2,0x939293,tx,.8,tz);
  for(let i=0;i<5;i++)cyl(.65-(i+1)*.046,.65-i*.046,.51,i%2?red:white,tx,1.15+i*.51,tz,24);
  for(let i=0;i<4;i++)box(.15,.25,.07,iron,tx,1.39+i*.53,tz+.62-i*.046);
  cyl(.66,.45,.18,iron,tx,3.54,tz,24);
  cyl(.69,.69,.075,white,tx,3.66,tz,24);
  for(let i=0;i<16;i++){
    const a=i*TAU/16;
    cyl(.015,.015,.29,iron,tx+cos(a)*.62,3.835,tz+sin(a)*.62,5);
    if(i%2===0)cyl(.025,.025,.68,iron,tx+cos(a)*.37,4.02,tz+sin(a)*.37,6);
  }
  add(new T.TorusGeometry(.62,.025,6,32),iron,tx,3.97,tz,PI/2);
  cyl(.51,.52,.09,iron,tx,4.36,tz);
  cyl(.03,.55,.39,red,tx,4.57,tz);
  cyl(.023,.023,.45,iron,tx,4.83,tz);
  box(.39,.19,.025,0xf6a542,tx+.2,4.94,tz);
  const lamps=new T.MeshBasicMaterial({color:0xffdc8b});
  const bulb=new T.Mesh(new T.CylinderGeometry(.36,.36,.62,12),lamps);
  bulb.position.set(tx,4,tz);scene.add(bulb);
  function house(x:number,z:number,s:number){
    box(1.14*s,.68*s,.82*s,white,x,.71+.34*s,z);
    for(const side of [-1,1]){
      box(.84*s,.115*s,1.11*s,red,x+side*.31*s,.71+.84*s,z,-side*.61);
      box(.23*s,.28*s,.06,iron,x+side*.32*s,.71+.34*s,z+.412*s);
      const window=new T.Mesh(new T.BoxGeometry(.17*s,.21*s,.07),lamps);
      window.position.set(x+side*.32*s,.71+.34*s,z+.421*s);scene.add(window);
    }
    box(.19*s,.5*s,.07,wood,x,.71+.25*s,z+.41*s);
    box(.13*s,.43*s,.17*s,iron,x+.31*s,.71+s,z-.14*s);
  }
  house(-.87,.34,1.04);house(1.77,.14,.72);
  for(let i=0;i<15;i++){
    const z=.8+i*.16,h=.79-i*.028;
    box(.59,.084,.15,i%2?wood:0xbd8960,-.21,h,z);
    if(i%4===2)for(const k of [-1,1])cyl(.045,.05,h+.28,0x624634,-.21+k*.27,h/2,z,7);
  }
  collect();
  for(const k of [-1,1]) {
    const edge=k*.73;
    box(.08,.36,.08,wood,edge,.17,0,-k*.45);
    box(.98,.22,.42,0x692f23,edge*.46,.11,0,k*.15);
    const shape=new T.Shape();
    shape.moveTo(.04*k,.47);shape.lineTo(.65*k,.49);shape.quadraticCurveTo(.35*k,1.12,.04*k,k===1?1.29:1.66);
    add(new T.ExtrudeGeometry(shape,{depth:.02,bevelEnabled:false}),k===1?0xf4ac55:0xfff4d8,0,0,0);
  }
  box(1.53,.12,.47,0xfce7c4,0,.25,0);cyl(.023,.025,1.65,iron,0,1,0,7);
  box(.27,.13,.02,red,.14,1.74,0);
  const ship=collect();
  const flare=new T.Mesh(new T.ConeGeometry(.84,7,32,1,true).rotateZ(PI/2).translate(3.5,0,0),
    new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms,
      vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 tex;uniform float night;void main(){gl_FragColor=vec4(1.,.73,.32,night*.25*tex.y*tex.y);}`}));
  flare.position.copy(bulb.position);scene.add(flare);
  const light=new T.PointLight(0xffaf50,6,4);
  light.position.set(tx,4,tz+.39);scene.add(light);
  const warm=new T.PointLight(0xffb759,3,4);
  warm.position.set(-.7,1.23,1.2);scene.add(warm);
  const fog=scene.fog=new T.Fog(0xb6c9bf,16,58);
  mount.appendChild(renderer.domElement);
  function resize(){
    const {clientWidth:w,clientHeight:h}=mount;
    if(!w||!h)return;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  }
  resize();
  const palette=[
    [0x06102c,0x494978,0x12233f,0x1e686e,0xffedc5],
    [0xf58f7b,0xffdea3,0x436584,0x61c8c1,0xffdb86],
    [0x319be9,0xf8f9db,0x006795,0x36cbb7,0xfff5d8],
    [0x955ea7,0xff9965,0x293e6b,0x497e8d,0xffb754],
  ].map(row=>row.map(hex=>new T.Color(hex)));
  function render(hour:number,angle:number){
    const t=hour*TAU/24,az=angle*PI/180+.17+.22*sin(t);
    const radius=12.4+Math.max(0,1.55-camera.aspect)*5.2+.32*sin(2*t);
    camera.position.set(radius*sin(az),4.80+.38*sin(t+.7),radius*cos(az));
    camera.lookAt(.05,1.88,0);
    const f=hour/6,i=Math.floor(f)%4;
    let blend=f-Math.floor(f);
    if (i===0||i===2)blend=blend**2.5;else blend=1-(1-blend)**2.5;
    [uniforms.top,uniforms.bottom,uniforms.deep,uniforms.shallow,uniforms.glow].forEach((u,k)=>u.value.lerpColors(palette[i][k],palette[(i+1)%4][k],blend));
    const day=T.MathUtils.smoothstep(-cos(t),-.44,.39),night=1-day;
    uniforms.orb.value.set(-.54*sin(t)-.03,.047+.14*Math.abs(cos(t)),-1).normalize();
    uniforms.phase.value=t;uniforms.night.value=night;
    sun.intensity=.34+day*2.28;sun.position.set(-8*sin(t)-3,4+day*5,3);
    sun.color.copy(uniforms.glow.value);
    fill.intensity=.68+day*1.32;fill.color.set(0x86a8ff).lerp(new T.Color(0xfff9e9),day);
    fog.color.copy(uniforms.bottom.value);
    warm.intensity=night*3;light.intensity=night*5;
    flare.rotation.y=-4*t;
    const waterY=.05+.095*sin(2*t);
    water.position.y=waterY;
    ship.position.set(-.2+4.75*cos(t+.66),waterY+.055*sin(t*13),3.76*sin(t+.66)-.02);
    ship.rotation.set(.07*sin(12*t),-t-.66-PI/2,.038*cos(16*t));
    renderer.render(scene,camera);
  }
  function dispose(){
    const materials=new Set<T.Material>();
    scene.traverse(item=>{if(item instanceof T.Mesh){item.geometry.dispose();materials.add(item.material);}});
    materials.forEach(material=>material.dispose());renderer.dispose();renderer.domElement.remove();
  }
  return {render,resize,dispose};
}
