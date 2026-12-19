import * as T from 'three';
import {paintWing, seeded} from './bloom-wings';
import {paintStreams} from './bloom-streams';
import {paintBody} from './bloom-body';
import {paintNebula} from './bloom-nebula';

const pose = `
uniform float clock, press;
uniform vec2 extent, cursor;
mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
vec3 flight(vec3 p,float layer) {
  float s=sign(p.x), r=abs(p.x), t=clock;
  float beat=2.18*t+0.37*sin(t*1.35);
  float sweep=0.40-0.44*cos(beat-0.001*r+0.20);
  if(layer<3.5){
    if(layer<1.5){
      float tail=smoothstep(160.,610.,length(p.xy));
      p.y+=tail*(32.*sin(2.*t-r*.012)+18.*cos(t+p.y*.02));
      p.x+=tail*39.*cos(1.7*t+p.y*.016+s);
      sweep*=.48;
    }else if(layer<2.5){
      sweep=.72*sweep-.12*sin(beat+.65);
    }else{
      p.y+=r*(.053*sin(beat-.0025*r+.42)-.055*sweep);
    }
    p.xz=turn(s*sweep)*p.xz;
    p.z+=23.*sin(r*.008)*cos(p.y*.009+t);
  }else{
    p.x+=smoothstep(80.,230.,p.y)*8.*sin(t*1.9+p.y*.02);
    p.z+=12.;
  }
  p.xz=turn(.13*sin(t*.64)+.20*cursor.x)*p.xz;
  p.yz=turn(.075+.065*cos(.95*t)-cursor.y*.085)*p.yz;
  p.xy=turn(.043*sin(t*.71)+cursor.x*.032)*p.xy;
  p.y+=12.*sin(t*1.36)+10.;
  p.xy*=2950./(2950.-p.z);
  return p;
}
float influence(vec2 p){
  return press*(.54+.46*exp(-length(p-cursor*extent)*.002));
}`;

const wingVertex = pose + `
uniform float layer;
varying vec2 vUv, world;
void main(){
  vUv=uv;
  vec3 p=position;
  if(layer==0.){
    vUv=.5+(uv-.5)*extent/max(1190.,max(extent.x,extent.y))*.954+cursor*.006;
    gl_Position=vec4(p.xy,0.,1.);
  }else{
    p=flight(p,layer);
    gl_Position=vec4(p.xy/extent,0.,1.);
  }
  world=p.xy;
}`;

const wingFragment = `
uniform sampler2D tex;
uniform float layer, clock, press;
uniform vec2 cursor,extent;
varying vec2 vUv,world;
void main(){
  vec4 ink=texture2D(tex,vUv);
  if(layer==0.){
    vec2 p=world*extent;
    float d=length(p-cursor*extent);
    vec3 haze=vec3(.082,.15,.38)*exp(-length(p-vec2(0.,75.))*.0037);
    haze+=vec3(.3,.11,.027)*exp(-length(p+vec2(0.,68.))*.006);
    haze+=vec3(.55,.39,.18)*press*exp(-d*.009);
    gl_FragColor=vec4(ink.rgb+haze,1.);
  }else{
    if(ink.a<.003)discard;
    float proximity=exp(-length(world-cursor*extent)*.002);
    float sweep=abs(sin(abs(world.x)*.006+world.y*.003-clock*1.36));
    ink.rgb*=1.02+.26*pow(sweep,12.);
    ink.rgb+=ink.rgb*ink.rgb*vec3(.04,.06,.1);
    ink.a*=1.-smoothstep(.0,1.,press*(.79+.42*proximity));
    gl_FragColor=ink;
  }
}`;

const dustVertex = pose + `
attribute vec3 tint;
attribute vec3 data;
uniform float density;
varying vec4 light;
void main(){
  float a=data.x, seed=data.y, layer=data.z;
  vec3 p=position;
  if(layer>0.){
    p=flight(p,layer);
  }else{
    p.xy+=vec2(22.*cos(clock*.51+a*7.),clock*8.+10.*sin(a+clock));
    p.y=mod(p.y+1200.,2400.)-1200.;
  }
  float force=influence(p.xy);
  vec2 dir=p.xy-cursor*extent;
  float speed=force*(60.+380.*seed);
  vec2 axis=vec2(cos(a),sin(a));
  p.xy+=speed*(axis*.87+dir/(1.+length(dir))*.53);
  p.xy=cursor*extent+turn(force*(.23+.48*seed+.15*cos(clock*2.+a)))*(p.xy-cursor*extent);
  // Wind the released scales into a spiral galaxy that follows the fingertip.
  float whirl=smoothstep(.32,1.,press);
  if(layer>0. && a<4.65){
    float arm=mod(floor(a*89.),5.);
    float radius=32.+seed*521.;
    float theta=arm*1.25664+clock*.75+seed*4.6+.14*sin(a*201.)+.17*sin(seed*8.);
    vec2 spiral=vec2(cos(theta),sin(theta)*.65)*radius;
    spiral+=axis*(13.+seed*37.);
    p.xy=mix(p.xy,cursor*extent+turn(.4)*spiral,whirl);
  }
  float pulse=.52+.48*sin(a*35.+clock*(1.3+seed*2.2));
  float flare=pow(seed,18.);
  float alpha=layer==0.?(.43+.53*pulse):(.11+.52*flare+.52*press)*pulse;
  vec3 fire=mix(vec3(.22,.65,1.),vec3(1.,.47,.1),step(2.5,mod(floor(a*89.),5.)));
  light=vec4(mix(tint,fire,whirl*.82),alpha);
  gl_PointSize=clamp((1.9+3.*pulse+8.*flare+press*2.)*density,1.,29.);
  gl_Position=vec4(p.xy/extent,0.,1.);
}`;
const dustFragment = `
varying vec4 light;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float d=dot(p,p);
  gl_FragColor=vec4(light.rgb,light.a*(exp(-d*28.)+.21*exp(-d*4.)));
}`;

export function buildBloomScene(mount: HTMLElement) {
  const renderer = new T.WebGLRenderer({alpha:false, antialias:false, preserveDrawingBuffer:true});
  const scene = new T.Scene(), camera = new T.Camera();
  const canvas = renderer.domElement;
  const uniforms = {
    clock:{value:0}, press:{value:0}, density:{value:1},
    extent:{value:new T.Vector2()}, cursor:{value:new T.Vector2()},
  };
  const random=seeded(872);
  const vertices:number[]=[], colors:number[]=[], seeds:number[]=[];
  const textures:T.CanvasTexture[]=[];
  const batches:(T.Mesh<T.PlaneGeometry,T.ShaderMaterial>|T.Points<T.BufferGeometry,T.ShaderMaterial>)[]=[];
  function add(batch:typeof batches[number]){
    batch.frustumCulled=false;
    batch.renderOrder=batches.length;
    scene.add(batch); batches.push(batch);
  }
  function layer(id:number,x:number,y:number,w:number,h:number,scale:number,paint:(c:CanvasRenderingContext2D)=>void){
    const surface=document.createElement('canvas');
    surface.width=w*scale; surface.height=h*scale;
    const c=surface.getContext('2d',{willReadFrequently:id>=2});
    if(!c) throw Error('Canvas 2D unavailable');
    c.setTransform(scale,0,0,scale,-x*scale,-y*scale);
    paint(c);
    const tex=new T.CanvasTexture(surface);
    textures.push(tex);
    const pixels=id>=2?c.getImageData(0,0,surface.width,surface.height).data:null;
    for(const sign of id===0||id===4?[1]:[1,-1]){
      const mesh=id===0?new T.PlaneGeometry(2,2):new T.PlaneGeometry(w,h,44,34);
      if(id!==0)mesh.translate(x+w/2,-y-h/2,0).scale(sign,1,1);
      const mat=new T.ShaderMaterial({
        uniforms:{...uniforms,tex:{value:tex},layer:{value:id}},
        vertexShader:wingVertex,fragmentShader:wingFragment,
        depthTest:false,depthWrite:false,transparent:true,side:T.DoubleSide,
        blending:id===1?T.AdditiveBlending:T.NormalBlending,
      });
      mat.forceSinglePass=true;
      add(new T.Mesh(mesh,mat));
      if(!pixels)continue;
      for(let i=0;i<(id===4?10000:22000);i++){
        const u=Math.floor(random()*surface.width),v=Math.floor(random()*surface.height);
        const k=(u+v*surface.width)*4;
        const angle=random()*6.283, distance=random();
        if(pixels[k+3]<65)continue;
        vertices.push(sign*(x+u/scale),-y-v/scale,0);
        colors.push(.29+pixels[k]/250,.21+pixels[k+1]/240,.18+pixels[k+2]/240);
        seeds.push(angle,distance,id);
      }
    }
  }
  function dispose(){
    canvas.remove();
    for(const obj of batches){obj.geometry.dispose();obj.material.dispose();}
    for(const tex of textures)tex.dispose();
    renderer.dispose();
    scene.clear();
  }
  function frame(w:number,h:number,ratio:number){
    const scale=Math.min(w/1100,h/870);
    renderer.setDrawingBufferSize(w,h,ratio);
    uniforms.extent.value.set(w/(2*scale),h/(2*scale));
    uniforms.density.value=scale*ratio;
  }
  function resize(){
    const w=Math.max(1,mount.clientWidth),h=Math.max(1,mount.clientHeight);
    frame(w,h,Math.min(window.devicePixelRatio||1,1.75,2200/Math.max(w,h)));
  }
  function render(seconds:number,x:number,y:number,press:number){
    uniforms.clock.value=seconds;
    uniforms.cursor.value.set(x,y);
    uniforms.press.value=press;
    renderer.render(scene,camera);
  }
  // Reframe the original layers at the output resolution, then restore the stage before paint.
  function capture(target:CanvasRenderingContext2D,seconds:number,x:number,y:number){
    const gl=renderer.getContext();
    if(gl.isContextLost())return false;
    const {width,height}=target.canvas;
    try{
      frame(width,height,1);
      if(gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==height)return false;
      render(seconds,x,y,0);
      target.drawImage(canvas,0,0);
      return !gl.isContextLost();
    }finally{
      if(!gl.isContextLost()){
        resize();
        render(seconds,x,y,0);
      }
    }
  }
  try{
    layer(0,-1200,-1200,2400,2400,.75,paintNebula);
    layer(1,0,-100,740,650,1.5,paintStreams);
    layer(2,-6,-50,400,412,2,c=>paintWing(c,true));
    layer(3,-6,-350,502,444,2,c=>paintWing(c,false));
    layer(4,-180,-320,360,640,2,paintBody);
    for(let i=0;i<3600;i++){
      vertices.push(random()*2600-1300,random()*2400-1200,0);
      colors.push(...(random()>.7?[1,.66,.36]:[.54,.77,1]));
      seeds.push(random()*6.283,random(),0);
    }
    const dust=new T.BufferGeometry();
    dust.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    dust.setAttribute('tint',new T.Float32BufferAttribute(colors,3));
    dust.setAttribute('data',new T.Float32BufferAttribute(seeds,3));
    add(new T.Points(dust,new T.ShaderMaterial({
      uniforms,vertexShader:dustVertex,fragmentShader:dustFragment,
      depthTest:false,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    })));
    resize();
    renderer.debug.onShaderError=(_gl,program)=>{throw Error(_gl.getProgramInfoLog(program)||'Bloom shader failed');};
    render(0,0,0,0);
    mount.appendChild(canvas);
  }catch(error){dispose();throw error;}
  return {render,resize,capture,dispose};
}
