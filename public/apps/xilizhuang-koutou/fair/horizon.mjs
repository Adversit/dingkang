import * as T from 'three';

const noise = `
float randomAt(vec2 p) {
  vec3 v=fract(p.xyx*.1031);
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(randomAt(i),randomAt(i+vec2(1,0)),f.x),
    mix(randomAt(i+vec2(0,1)),randomAt(i+vec2(1,1)),f.x),f.y);
}
float hills(vec2 p) {
  return .52*noise(p)+.27*noise(p*2.28)+.14*noise(p*4.71)+.07*noise(p*9.48);
}`;
const vertexShader = `
varying vec3 vWorld;
void main(){
  vWorld=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`;
const skyShader = `
#ifdef VALLEY_MIST
uniform vec3 valleyMist;
#endif
uniform float dusk;
uniform float clock;
varying vec3 vWorld;
${noise}
void main(){
  vec3 ray=normalize(vWorld-cameraPosition);
  float h=max(0.,ray.y);
  vec3 sunrise=mix(vec3(1.,.854,.649),vec3(.121,.56,.804),pow(min(1.,h*1.7),.76));
  vec3 midnight=mix(vec3(.277,.342,.524),vec3(.042,.079,.194),pow(min(1.,h*1.8),.68));
  vec3 col=mix(sunrise,midnight,dusk);
  vec2 stars=ray.xy*362.;
  float star=randomAt(floor(stars));
  col+=dusk*step(.997,star)*.81*(1.-smoothstep(.02,.29,length(fract(stars)-.5)));
  vec3 light=normalize(vec3(-.2,.193,-1.));
  float dist=length(ray-light);
  col+=mix(vec3(1.,.575,.3),vec3(.15,.26,.45),dusk)*exp(-dist*5.)*.74;
  col=mix(col,mix(vec3(1.,1.,.87),vec3(.97,.954,.83),dusk),1.-smoothstep(.049,.052,dist));
  vec2 cloud=vec2(ray.x+ray.z*.3,h*2.)/(h+.13);
  float cloudNoise=hills(cloud*vec2(1.4,8.)+vec2(clock*.009,0.));
  col=mix(col,mix(vec3(1.,.944,.837),vec3(.444,.502,.675),dusk),smoothstep(.52,.72,cloudNoise)*.71);
  // Each ridge is sampled in the same azimuth as the camera, so it turns with the valley.
  float a=atan(ray.x,-ray.z);
  for(int i=0;i<4;i++) {
    float row=float(i);
    vec2 ridge=vec2(a*(3.8+.72*row),14.34+37.6*row);
    float altitude=.017-.028*row+.164*hills(ridge);
    float edge=1.-smoothstep(altitude,altitude+.0018,ray.y);
    float wash=1.-smoothstep(altitude-.17,altitude,ray.y);
    vec3 range=mix(vec3(.625,.704,.704),vec3(.377,.58,.563),row*.30);
    range+=wash*vec3(.17,.108,.088);
    range+=.048*noise(ridge*vec2(7.,14.)+ray.y*18.);
    range=mix(range,vec3(.19,.27,.422)-vec3(.042,.05,.067)*row,dusk);
    col=mix(col,range,edge);
  }
  vec4 skyColor=sRGBTransferEOTF(vec4(col,1.));
  #ifdef VALLEY_MIST
    skyColor.rgb=mix(valleyMist,skyColor.rgb,smoothstep(-.022,.070,ray.y));
  #endif
  gl_FragColor=linearToOutputTexel(skyColor);
}`;

const waterShader = `
uniform float dusk;
uniform float clock;
varying vec3 vWorld;
${noise}
void main(){
  vec3 ray=normalize(vWorld-cameraPosition);
  vec2 uv=vWorld.xz;
  float remote=smoothstep(8.,78.,-uv.y-12.);
  float longWave=noise(uv*vec2(.98,4.)+vec2(clock*.17,clock*.49));
  float ripple=noise(uv*vec2(1.42,9.7)+vec2(clock*.36,-clock*.45));
  vec3 col=mix(vec3(.11,.51,.55),vec3(.65,.793,.815),remote);
  col=mix(col,mix(vec3(.066,.17,.25),vec3(.22,.32,.49),remote),dusk);
  float flash=exp(-abs(ray.x+.198)*11.);
  col+=mix(vec3(1.,.789,.512),vec3(.535,.716,.973),dusk)*flash*(.28+ripple*.46);
  col+=(longWave-.5)*.12;
  col+=smoothstep(.78,1.02,longWave*.6+ripple*.42+flash*.19)*vec3(.94,.915,.746);
  gl_FragColor=linearToOutputTexel(sRGBTransferEOTF(vec4(col,1.)));
}`;

export function mountainSky(dusk,clock,radius,mist){
  const sky=new T.Mesh(new T.SphereGeometry(radius,40,20),
    new T.ShaderMaterial({uniforms:{clock,dusk},vertexShader,fragmentShader:skyShader,side:T.BackSide,depthWrite:false}));
  if(mist){
    sky.material.defines.VALLEY_MIST=1;
    sky.material.uniforms.valleyMist={value:mist.color};
  }
  sky.renderOrder=10;
  return sky;
}

export function horizon(scene,small) {
  const dusk={value:0},clock={value:0};
  const sky=mountainSky(dusk,clock,140);
  const lake=new T.Mesh(new T.PlaneGeometry(260,130),
    new T.ShaderMaterial({uniforms:{dusk,clock},vertexShader,fragmentShader:waterShader}));
  lake.rotation.x=-Math.PI/2;lake.position.set(0,-.24,-82);
  const sun=new T.DirectionalLight(0xffd9a8,2);
  sun.shadow.mapSize.setScalar(small?1024:2048);
  Object.assign(sun.shadow.camera,{left:-14,right:14,top:13,bottom:-13,near:.5,far:75});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00032; sun.shadow.normalBias=.022; sun.shadow.radius=2.4;
  const fill=new T.HemisphereLight(0xfff8ed,0xf3cba5,1.94);
  const rim=new T.DirectionalLight(0xfff4de,.6);
  rim.position.set(-4,4,-5);
  const day=new T.Color(0xffdfb4),night=new T.Color(0x476289);
  const fog=scene.fog=new T.Fog(0xffe2b4,10,52);
  const daylight=new T.Color(0xffe0b6),moonlight=new T.Color(0xb6d5ff);
  const lamp=new T.PointLight(0xff9e49,0,7,1.6);
  scene.add(sky,lake,sun,sun.target,fill,rim,lamp);
  function update(camera,target,time,k,shadows) {
    sun.castShadow=shadows;
    sky.position.copy(camera.position);
    dusk.value=k;clock.value=time;
    sun.position.set(target.x+15,19,target.z-4);
    sun.target.position.set(target.x,0,target.z);
    sun.color.lerpColors(daylight,moonlight,k);
    sun.intensity=2.67-1.72*k;
    fill.intensity=1.66-.86*k;
    fill.color.setRGB(1-.65*k,.97-.47*k,1);
    rim.intensity=.55-.36*k;
    lamp.position.set(target.x-1.68,2.81,target.z+1.7);
    lamp.intensity=17*k;
    fog.color.lerpColors(day,night,k);
  }
  return update;
}
