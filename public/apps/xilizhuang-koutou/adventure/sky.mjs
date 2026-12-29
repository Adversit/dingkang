import * as T from 'three';
import {TAU,random} from './forms.mjs';

const sun=new T.Vector3(-.36,.342,-1).normalize();
function skyDome(){
  // No external textures: a sky gradient and a halo around a low autumn sun.
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{sun:{value:sun},late:{value:0}},
    vertexShader:`
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 dir;
      uniform vec3 sun;
      uniform float late;
      void main(){
        vec3 n=normalize(dir);
        float dusk=smoothstep(-.01,.66,n.y);
        vec3 low=mix(vec3(1.,.90,.64),vec3(1.,.29,.128),late);
        vec3 high=mix(vec3(.095,.53,.98),vec3(.036,.047,.19),late);
        vec3 sky=mix(low,high,pow(dusk,.57));
        float dist=length(n-sun);
        sky=mix(sky,vec3(1.,.80,.36),.75*exp(-dist*4.2));
        sky+=vec3(.94,.64,.27)*exp(-dist*12.);
        sky=mix(sky,vec3(1.3,1.1,.85),1.-smoothstep(.049,.051,dist));
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new T.Mesh(new T.SphereGeometry(94,40,20),material);
}

function ridgeline(depth,base,h,radius,ink,light,rand){
  const steps=178,positions=[],colors=[],triangles=[];
  const baseColor=new T.Color(ink),faceColor=new T.Color(light);
  for(let i=0;i<=steps;i++){
    const angle=(i%steps)*TAU/steps;
    const x=Math.cos(angle),z=Math.sin(angle);
    const slope=Math.sin(11*angle+depth)*.123+Math.sin(5*angle+depth)*.173+Math.sin(21*angle+depth*.7)*.049;
    const shift=(i===0||i===steps)?0:rand();
    const top=base+h*(.7+slope+shift*.063);
    const r=radius+shift*3;
    const color=baseColor.clone().lerp(faceColor,.22+shift*.36+.27*Math.sin(angle*13+depth));
    positions.push(r*x,top,r*z,(r-3)*x,top*.56,(r-3)*z,(r-8)*x,-7,(r-8)*z);
    colors.push(color.r,color.g,color.b,baseColor.r,baseColor.g,baseColor.b,
      baseColor.r*.64,baseColor.g*.64,baseColor.b*.64);
    if(i<steps){
      const j=i*3;
      triangles.push(j,j+3,j+4,j+4,j+1,j,j+1,j+4,j+2,j+2,j+4,j+5);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(triangles);
  return new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}));
}

export function environment(scene,small){
  const backdrop=skyDome(),range=new T.Group();
  const rand=random(1457);
  const ridges=[
    ridgeline(3,6,14,85,0x9fbabe,0xe6d6b0,rand),
    ridgeline(6,4,10,73,0x618f94,0xb2c6ad,rand),
    ridgeline(11,1,8,62,0x9dbca5,0xadc3a0,rand),
  ];
  range.add(...ridges,backdrop);
  scene.add(range);
  const clouds=new T.Group();
  const cloudGeo=new T.IcosahedronGeometry(1,1),cMaterial=new T.MeshBasicMaterial({color:0xfff9d8,fog:false});
  range.add(clouds);
  for(let i=0;i<9;i++){
    const angle=TAU/9*i+.15+rand()*.41;
    const cluster=new T.Group();
    cluster.position.set(72*Math.sin(angle),18+rand()*23,72*Math.cos(angle));
    cluster.rotation.y=angle;
    for(let j=-2;j<=2;j++){
      const cloud=new T.Mesh(cloudGeo,cMaterial);
      cloud.scale.set(3+rand()*4.2,.54+Math.max(0,2-Math.abs(j))*.86,2.7);
      cloud.position.set(j*2.78,.63-Math.abs(j)*.66,rand()*1.3);
      cluster.add(cloud);
    }
    clouds.add(cluster);
  }
  const ambient=new T.HemisphereLight(0xfffbef,0xb4b3c2,2.09);
  const key=new T.DirectionalLight(0xffebb9,2.24);
  const rim=new T.DirectionalLight(0xffefbd,1.13);
  rim.position.set(-1.2,1,-1.8);
  scene.add(key,key.target,ambient,rim);
  key.castShadow=true;
  key.shadow.mapSize.setScalar(small?1024:2048);
  const size=small?17:22;
  Object.assign(key.shadow.camera,{near:1,far:78,left:-size,right:size,top:size,bottom:-size});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias=-.00038;
  key.shadow.normalBias=.03;
  key.shadow.radius=1.65;
  scene.fog=new T.FogExp2(0xd3e5d8,.0205);
  const fog=new T.Color(0xd3e5d8),dusk=new T.Color(0xe1a589);
  const cloudColor=new T.Color(0xfff9d8),peach=new T.Color(0xf0906a);
  const cached=new T.Vector2(Infinity,Infinity);
  function update(camera,late,t){
    range.position.copy(camera.position);
    clouds.rotation.y=t*.0022;
    backdrop.material.uniforms.late.value=late;
    cMaterial.color.copy(cloudColor).lerp(peach,late);
    for(const r of ridges)r.material.color.setRGB(1-.44*late,1-.68*late,1-.46*late);
    scene.fog.color.copy(fog).lerp(dusk,late);
    ambient.intensity=2.09-.82*late;
    key.intensity=1.98-1.47*late;
    rim.intensity=.83+.73*late;
    const {x,z}=camera.position;
    if(Math.abs(x-cached.x)<6&&Math.abs(z-cached.y)<6)return false;
    cached.set(x,z);
    key.position.set(x-16,26,z+11);
    key.target.position.set(x,0,z);
    return true;
  }
  return {update};
}
