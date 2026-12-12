import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import {tideShot} from './tide-timeline';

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
      float band=d.y-.32-.092*sin(5.*d.x+phase*2.)-.038*sin(11.*d.x-phase*3.);
      float silk=exp(-abs(band)*10.)*(.7+.19*sin(d.x*85.+phase*7.)+.11*sin(d.x*155.-phase*9.));
      col+=night*silk*mix(vec3(.03,.6,.46),vec3(.32,.09,.52),smoothstep(-.05,.09,band));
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
      float streak=abs(p.x-.58+wave*.55);
      col+=vec3(1.,.45,.10)*night*exp(-streak*2.)*line*rip;
      col+=vec3(.05,.39,.42)*night*(.45+.5*wave)*(1.-smoothstep(0.,6.,streak));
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
  // Sculpt the whale along the spine, using separate facets for the ventral pleats.
  const stations=[
    [-3.3,.09,.12],[-2.85,.16,.16],[-2.2,.21,.22],[-1.4,.44,.46],
    [-.48,.75,.73],[.32,.88,.86],[1.24,.83,.85],[2.05,.57,.66],[2.41,.32,.45],[2.56,.04,.05],
  ];
  const panels=[0x122d62,0x125092,0x117da5,0x2caebe,0x9af9e8,0xffedca,0xabe8e9,0xffedca];
  function skin([x,h,w]:number[],a:number){
    return [x,h*cos(a),w*sin(a)];
  }
  for(let j=0;j<16;j++){
    const verts:number[]=[];
    for(let i=1;i<stations.length;i++){
      const a=j*TAU/16,b=(j+1)*TAU/16;
      const p=skin(stations[i-1],a),q=skin(stations[i],a);
      const r=skin(stations[i-1],b),s=skin(stations[i],b);
      verts.push(...p,...r,...q,...q,...r,...s);
    }
    const facet=new T.BufferGeometry();
    facet.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    add(facet,panels[Math.min(j,15-j)],0,0,0);
  }
  // Swept flukes and paired pectoral fins. Rotation exposes both surfaces in flight.
  for(const side of [-1,1]){
    const tail=new T.Shape();
    tail.moveTo(-2.8,0);tail.quadraticCurveTo(-2.65,1.18,-3.66,1.78);
    tail.quadraticCurveTo(-3.37,.97,-3.54,.19);tail.lineTo(-3.2,0);
    add(new T.ExtrudeGeometry(tail,{depth:.1,bevelEnabled:false}),0x1587aa,0,0,0,side*1.14);
    const fin=new T.Shape();
    fin.moveTo(0,0);fin.quadraticCurveTo(-.24,1.12,-1.94,1.75);
    fin.quadraticCurveTo(-1.16,.74,-.73,0);
    add(new T.ExtrudeGeometry(fin,{depth:.09,bevelEnabled:false}),0x1e8aa9,.9,-.09,.61*side,side*2.25);
    add(new T.SphereGeometry(.085,8,6),0x071934,1.74,.08,side*.74);
    add(new T.SphereGeometry(.037,8,6),0xffd78a,1.776,.10,side*.805);
  }
  const dorsal=new T.Shape();
  dorsal.moveTo(-1.8,.23);dorsal.lineTo(-1.38,.93);dorsal.lineTo(-.66,.59);
  add(new T.ExtrudeGeometry(dorsal,{depth:.13,bevelEnabled:false}),0x125092,0,0,-.065);
  const whale=collect();
  whale.material.emissive.set(0x092337);
  // Morph the tail progressively along the spine without breaking the silhouette.
  const positions=whale.geometry.getAttribute('position');
  const bend=new Float32Array(positions.count*3);
  for(let i=0;i<positions.count;i++)bend[i*3+1]=Math.pow(Math.max(0,-positions.getX(i))/3.4,2);
  whale.geometry.morphTargetsRelative=true;
  whale.geometry.morphAttributes.position=[new T.BufferAttribute(bend,3)];
  whale.updateMorphTargets();

  const gold=new T.MeshBasicMaterial({color:0xffda86});
  const ice=new T.MeshBasicMaterial({color:0x83fff0});
  // A dotted constellation follows each cheek, lifted just above the faceted skin.
  const freckles=new T.InstancedMesh(new T.OctahedronGeometry(1),ice,48);
  const mark=new T.Object3D();
  let index=0;
  for(const side of [-1,1]){
    for(let k=0;k<24;k++){
      const u=k/24;
      const x=-.45+2.08*u;
      const h=.72+.16*sin(PI*u),a=1.04+.23*sin(8*u)+.16*(k%2);
      mark.position.set(x,h*cos(a),side*(h+.05)*sin(a));
      mark.scale.setScalar(k%4===0?.056:.027);
      mark.updateMatrix();
      freckles.setMatrixAt(index++,mark.matrix);
    }
  }
  whale.add(freckles);
  const halo=new T.Group();
  scene.add(halo);
  for(let i=0;i<3;i++){
    const ring=new T.Mesh(new T.TorusGeometry(3.62+i*.21,i===0?.036:.012,5,128,i===0?TAU:PI*1.48),i===1?ice:gold);
    ring.rotation.z=i*PI;halo.add(ring);
  }
  const beads=new T.InstancedMesh(new T.OctahedronGeometry(1),gold,36);
  for(let i=0;i<36;i++){
    const a=i*TAU/36;
    mark.position.set(3.83*cos(a),3.83*sin(a),0);
    mark.rotation.z=a;mark.scale.setScalar(i%9===0?.18:.055);
    mark.updateMatrix();
    beads.setMatrixAt(i,mark.matrix);
  }
  halo.add(beads);
  const veil=new T.Mesh(new T.PlaneGeometry(11,11),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`varying vec2 v;void main(){
      v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 v;void main(){
      float r=length(v);
      float glow=exp(-42.*abs(r-.33));
      float rays=pow(.5+.5*cos(36.*atan(v.y,v.x)),6.);
      float inner=1.-smoothstep(.05,.36,r);
      gl_FragColor=vec4(mix(vec3(.1,.75,1.),vec3(1.,.6,.15),glow),
        .62*glow+inner*(.28+.11*rays));
    }`,
  }));
  halo.add(veil);
  const sparks=new Float32Array(540*3);
  const dust=new T.BufferGeometry();
  dust.setAttribute('position',new T.BufferAttribute(sparks,3).setUsage(T.DynamicDrawUsage));
  const spray=new T.Points(dust,new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying float hue;void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*v;
      gl_PointSize=clamp((60.+38.*sin(float(gl_VertexID)*76.))/(-v.z),1.,12.);
      hue=fract(float(gl_VertexID)*.618);
    }`,
    fragmentShader:`varying float hue;void main(){
      vec2 p=gl_PointCoord-.5;
      gl_FragColor=vec4(mix(vec3(.25,1.,1.),vec3(1.,.74,.19),hue),1.-smoothstep(.02,.48,length(p)));
    }`,
  }));
  spray.frustumCulled=false;scene.add(spray);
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
    [0x041330,0x574485,0x091834,0x065074,0xffedc5],
    [0xf58f7b,0xffdea3,0x436584,0x61c8c1,0xffdb86],
    [0x319be9,0xf8f9db,0x006795,0x36cbb7,0xfff5d8],
    [0x472c94,0xff955b,0x1a325d,0x368890,0xffb754],
  ].map(row=>row.map(hex=>new T.Color(hex)));
  function render(hour:number,angle:number){
    const shot=tideShot(hour,angle,camera.aspect);
    const {phase:t,azimuth:az,distance:radius,flight,x,y,z}=shot;
    camera.position.set(radius*sin(az),shot.cameraHeight,radius*cos(az));
    camera.lookAt(shot.targetX,shot.targetY,0);
    whale.visible=y>-3.4;
    whale.position.set(x,y,z);
    whale.rotation.set(.25*sin(4*t)-.24,.22*cos(3*t),shot.pitch,'ZYX');
    whale.morphTargetInfluences![0]=.75*sin(6*t);
    halo.visible=flight>.16;
    halo.position.set(x*.51,4.9,-7.5);
    halo.scale.setScalar(T.MathUtils.smoothstep(flight,.16,.92));
    halo.rotation.set(.22*sin(t*3),az*.7,t*2);
    spray.visible=flight>.12;
    if(spray.visible){
      for(let j=0;j<sparks.length/3;j++){
        const age=(hour/3+j*.618)%1,a=j*2.4+2*t;
        const tail=j<320;
        const r=tail ? .5+1.1*age : age*2.1;
        sparks[j*3]=tail?x-(1+age*5.1)*cos(shot.pitch):Math.sign(x)*5.6+r*cos(a);
        sparks[j*3+1]=tail?y+r*cos(a)-age*(2.8+3*sin(shot.pitch)):age*(1-age)*15*(1-flight);
        sparks[j*3+2]=tail?z+r*sin(a):-3.9+r*sin(a);
      }
      dust.attributes.position.needsUpdate=true;
    }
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
    const waterY=shot.tide;
    water.position.y=waterY;
    ship.position.set(-.2+4.75*cos(t+.66),waterY+.055*sin(t*13),3.76*sin(t+.66)-.02);
    ship.rotation.set(.07*sin(12*t),-t-.66-PI/2,.038*cos(16*t));
    renderer.render(scene,camera);
  }
  function dispose(){
    const materials=new Set<T.Material>();
    scene.traverse(item=>{
      if(item instanceof T.InstancedMesh)item.dispose();
      if(item instanceof T.Mesh||item instanceof T.Points){item.geometry.dispose();materials.add(item.material);}
    });
    materials.forEach(material=>material.dispose());renderer.dispose();renderer.domElement.remove();
  }
  return {render,resize,dispose};
}
