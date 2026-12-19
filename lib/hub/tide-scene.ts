import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import {tideShot} from './tide-timeline';
import {createWhale} from './tide-whale';
import {createSpray} from './tide-spray';
import {oceanFragment,skyFragment,seaPalette} from './tide-ocean';

const TAU=Math.PI*2;
const {sin,cos,PI}=Math;

/** Every moving object is sampled from the same clock, including after scrubbing. */
export function buildTideScene(mount:HTMLElement){
  // Reuse the context we probe: unavailable WebGL can go straight to the
  // standard film without asking Three.js to build an unusable renderer.
  const canvas=mount.ownerDocument.createElement('canvas');
  const settings={antialias:true,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:true} as const;
  const context=canvas.getContext('webgl2',settings) as WebGL2RenderingContext|null;
  if(!context)throw Error('当前浏览器无法使用 WebGL 2');
  const renderer=new T.WebGLRenderer({canvas,context,...settings});
  const pixelRatio=Math.min(devicePixelRatio,1.65);
  renderer.setPixelRatio(pixelRatio);
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(38,1,.1,170);
  const sun=new T.DirectionalLight(0xffedcb,2.6), fill=new T.HemisphereLight(0xfff6ef,0x91bcce,1.7);
  scene.add(sun,fill);
  const uniforms={
    top:{value:new T.Color()}, bottom:{value:new T.Color()},deep:{value:new T.Color()},shallow:{value:new T.Color()},
    glow:{value:new T.Color()},orb:{value:new T.Vector3()},night:{value:0},phase:{value:0},pixelHeight:{value:1},
  };
  const vertexShader=`varying vec3 pos; void main(){
    pos=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  }`;
  const sky=new T.Mesh(new T.SphereGeometry(108,40,24),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,vertexShader,fragmentShader:skyFragment,
  }));
  // Draw opaque geometry first, so hidden sky and ocean fragments can fail depth testing early.
  sky.renderOrder=2;scene.add(sky);
  const water=new T.Mesh(new T.PlaneGeometry(150,150),new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader:oceanFragment,
  }));
  water.renderOrder=1;water.rotation.x=-PI/2;scene.add(water);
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
  const red=0xd44b34,white=0xfff2d3,iron=0x162837,wood=0x946044,brass=0xe69949;
  // Merge the luminous panes and pier lamps, then give them soft, screen-facing halos.
  const lamps=new T.MeshBasicMaterial({color:0xffdc8b});
  const panes:T.BufferGeometry[]=[],glints:number[]=[],radii:number[]=[];
  function lantern(x:number,y:number,z:number,w:number,h:number,d:number,r:number){
    panes.push(new T.BoxGeometry(w,h,d).translate(x,y,z));
    glints.push(x,y,z+d*.55);radii.push(r);
  }
  const tx=.58,tz=-.34;
  cyl(.78,.84,.2,0x939293,tx,.8,tz);
  for(let i=0;i<5;i++)cyl(.65-(i+1)*.046,.65-i*.046,.51,i%2?red:white,tx,1.15+i*.51,tz,24);
  for(let i=0;i<4;i++){
    const y=1.39+i*.53,z=tz+.62-i*.046;
    box(.16,.28,.07,iron,tx,y,z);
    box(.21,.038,.115,brass,tx,y-.146,z+.018);
    if(i!==2)lantern(tx,y,z+.04,.085,.19,.017,.43);
  }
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
  cyl(.46,.53,.031,brass,tx,4.424,tz);
  cyl(.031,.031,.081,brass,tx,5.045,tz);
  const flag=new T.Shape();
  flag.moveTo(0,0);flag.lineTo(.43,-.09);flag.lineTo(0,-.17);
  add(new T.ExtrudeGeometry(flag,{depth:.018,bevelEnabled:false}),0xff9c3a,tx,4.98,tz);
  const bulb=new T.Mesh(new T.CylinderGeometry(.36,.36,.62,12),lamps);
  bulb.position.set(tx,4,tz);scene.add(bulb);
  glints.push(tx,4,tz+.41);radii.push(2.8);
  function house(x:number,z:number,s:number){
    box(1.14*s,.68*s,.82*s,white,x,.71+.34*s,z);
    const loft=new T.Shape();
    loft.moveTo(-.57*s,.66*s);loft.lineTo(.57*s,.66*s);loft.lineTo(0,1.05*s);
    add(new T.ExtrudeGeometry(loft,{depth:.82*s,bevelEnabled:false}),0xffcd91,x,.71,z-.41*s);
    const front=z+.41*s;
    for(const side of [-1,1]){
      const cx=x+side*.32*s,cy=.71+.34*s;
      box(.84*s,.115*s,1.11*s,red,x+side*.31*s,.71+.84*s,z,-side*.61);
      box(.84*s,.055*s,.04*s,0xff9951,x+side*.31*s,.71+.84*s,z+.56*s,-side*.61);
      for(let tile=1;tile<=3;tile++){
        box(.033*s,.04*s,1.1*s,0xa8352a,x+side*tile*.18*s,.71+(1.13-tile*.126)*s,z,-side*.61);
      }
      box(.265*s,.315*s,.055*s,iron,cx,cy,front);
      lantern(cx,cy,front+.04*s,.205*s,.255*s,.028*s,.95*s);
      box(.02*s,.26*s,.014*s,wood,cx,cy,front+.06*s);
      box(.21*s,.02*s,.014*s,wood,cx,cy+.024*s,front+.06*s);
      box(.31*s,.048*s,.14*s,wood,cx,cy-.165*s,front+.03*s);
    }
    lantern(x,.71+.798*s,front+.024*s,.136*s,.112*s,.03*s,.59*s);
    box(.19*s,.5*s,.07,wood,x,.71+.25*s,z+.41*s);
    box(.13*s,.43*s,.17*s,iron,x+.31*s,.71+s,z-.14*s);
  }
  house(-.87,.34,1.04);house(1.77,.14,.72);
  for(let i=0;i<15;i++){
    const z=.8+i*.16,h=.79-i*.028;
    box(.59,.084,.15,i%2?wood:0xbd8960,-.21,h,z);
    if(i%4===2)for(const k of [-1,1]){
      const px=-.21+k*.27;
      cyl(.045,.05,h+.28,0x624634,px,h/2,z,7);
      cyl(.055,.055,.04,brass,px,h+.133,z,7);
      lantern(px,h+.205,z,.067,.11,.067,.61);
      cyl(.019,.074,.05,iron,px,h+.28,z,7);
    }
  }
  collect();
  scene.add(new T.Mesh(mergeGeometries(panes),lamps));
  for(const pane of panes)pane.dispose();
  const halos=new T.BufferGeometry();
  halos.setAttribute('position',new T.Float32BufferAttribute(glints,3));
  halos.setAttribute('diameter',new T.Float32BufferAttribute(radii,1));
  const embers=new T.Points(halos,new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms,
    vertexShader:`attribute float diameter;uniform float pixelHeight;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=diameter*pixelHeight*projectionMatrix[1][1]*.5/(-eye.z);
      }`,
    fragmentShader:`uniform float night;void main(){
      vec2 uv=gl_PointCoord-.5;
      float d=length(uv);
      float light=(1.-smoothstep(.12,.5,d))*exp(-d*7.);
      gl_FragColor=vec4(1.,.43,.10,light*(.18+.81*night));
    }`,
  }));
  embers.renderOrder=2;scene.add(embers);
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
  const {whale,animate}=createWhale(scene);
  const spray=createSpray(scene,whale);
  const flare=new T.Mesh(new T.ConeGeometry(.84,7,32,1,true).rotateZ(PI/2).translate(3.5,0,0),
    new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms,
      vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 tex;uniform float night;void main(){gl_FragColor=vec4(1.,.73,.32,night*.26*tex.y*tex.y);}`}));
  flare.position.copy(bulb.position);scene.add(flare);
  const light=new T.PointLight(0xffaf50,6,4);
  light.position.set(tx,4,tz+.39);scene.add(light);
  const warm=new T.PointLight(0xffb759,3,4);
  warm.position.set(-.7,1.23,1.2);scene.add(warm);
  const cottageLight=new T.PointLight(0xff8643,1.6,2.6);
  cottageLight.position.set(1.73,1.18,1);scene.add(cottageLight);
  const fog=scene.fog=new T.Fog(0xb6c9bf,16,58);
  mount.appendChild(renderer.domElement);
  function resize(){
    const {clientWidth:w,clientHeight:h}=mount;
    if(!w||!h)return;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
    uniforms.pixelHeight.value=h*pixelRatio;
  }
  resize();
  const palette=seaPalette.map(row=>row.map(hex=>new T.Color(hex)));
  const daylight=new T.Color(0xfff9e9),moonlight=new T.Color(0x8cb6ff);
  const nightFill=new T.Color(0x83a2ff),lamplight=new T.Color(0xffbb54);
  function render(hour:number,angle:number){
    const shot=tideShot(hour,angle,camera.aspect);
    const {phase:t,azimuth:az,distance:radius,x,y,z}=shot;
    camera.position.set(radius*sin(az),shot.cameraHeight,radius*cos(az));
    camera.lookAt(shot.targetX,shot.targetY,0);
    whale.visible=y>-3.4;
    whale.position.set(x,y,z);
    whale.rotation.set(.25*sin(4*t)-.24,.22*cos(3*t),shot.pitch,'ZYX');
    animate(t);
    spray(shot);

    // Narrow twilight windows put the opening in sunset light and the crest under a full moon.
    const i=Math.floor(hour/6);
    const blend=i===0 ? T.MathUtils.smoothstep(hour,4,6)
      : i===1 ? T.MathUtils.smoothstep(hour,6,11.1)
      : i===2 ? T.MathUtils.smoothstep(hour,12,17) : T.MathUtils.smoothstep(hour,18,20);
    [uniforms.top,uniforms.bottom,uniforms.deep,uniforms.shallow,uniforms.glow].forEach((u,k)=>u.value.lerpColors(palette[i][k],palette[(i+1)%4][k],blend));
    const day=T.MathUtils.smoothstep(-cos(t),-.48,.6),night=1-day;
    uniforms.orb.value.set(-.63*sin(t),.064+.018*Math.abs(cos(t))+.086*night,-1).normalize();
    uniforms.phase.value=t;uniforms.night.value=night;
    sun.intensity=1.12+day*1.41;sun.position.set(-8*sin(t)-3,6+day*4,3);
    sun.color.copy(moonlight).lerp(uniforms.glow.value,day);
    fill.intensity=.94+day*1.11;fill.color.copy(nightFill).lerp(daylight,day);
    fog.color.copy(uniforms.bottom.value);
    lamps.color.copy(daylight).lerp(lamplight,night);
    warm.intensity=night*1.65;light.intensity=night*5.8;
    cottageLight.intensity=night*.88;
    flare.rotation.y=-4*t;
    const waterY=shot.tide;
    water.position.y=waterY;
    ship.position.set(-.2+4.75*cos(t+.66),waterY+.055*sin(t*13),3.76*sin(t+.66)-.02);
    ship.rotation.set(.07*sin(12*t),-t-.66-PI/2,.038*cos(16*t));
    renderer.render(scene,camera);
  }
  function dispose(){
    const materials=new Set<T.Material>(),geometries=new Set<T.BufferGeometry>();
    scene.traverse(item=>{
      if(item instanceof T.InstancedMesh)item.dispose();
      if(item instanceof T.Mesh||item instanceof T.Points){geometries.add(item.geometry);materials.add(item.material);}
    });
    geometries.forEach(geometry=>geometry.dispose());
    materials.forEach(material=>material.dispose());
    renderer.dispose();renderer.domElement.remove();
  }
  return {render,resize,dispose};
}
